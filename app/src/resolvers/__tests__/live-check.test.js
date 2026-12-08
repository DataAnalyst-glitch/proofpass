import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runLiveCheck, loadEngineState, nextSourceState, failureReason, sourceStateKey, changeKvsKey, USER_AGENT, APP_VERSION } from '../live-check.js';
import { pack, PAGES, memKvs, clock, okFetch, blockedFetch, timeoutFetch, fetchCounter, pageFor, snapshotText, HOURS, appDir } from './helpers.js';

const run = (over) => runLiveCheck({ pack, allowedHost: 'immi.homeaffairs.gov.au', log: () => {}, ...over });

test('honest User-Agent: product + version + contact, no browser impersonation (D-019)', () => {
  assert.equal(USER_AGENT, `ProofPass/${APP_VERSION} (+https://gist.github.com/DataAnalyst-glitch/92d4c64bfb10e1a5a3ff665c35761568)`);
  assert.doesNotMatch(USER_AGENT, /Mozilla|Chrome|Safari|Gecko|Edge/i);
  const desk = readFileSync(path.join(appDir, 'src', 'resolvers', 'desk.js'), 'utf8');
  assert.match(desk, /'User-Agent': USER_AGENT/);
  assert.doesNotMatch(desk, /Mozilla|retry/i);
});

test('success: confirms 5 changes, writes source states, item quote states, public data only', async () => {
  const kvs = memKvs();
  const now = clock();
  const out = await run({ kvs, now, fetchPage: okFetch() });
  assert.equal(out.attempted, 2);
  assert.equal(out.confirmedChanges, 5);
  const s1 = await kvs.get(sourceStateKey('AU-500', 'AU500-S1'));
  assert.equal(s1.lastConfirmedAt, '2026-12-08T03:00:00.000Z');
  assert.equal(s1.lastAttempt.ok, true);
  assert.equal(s1.fingerprintChangedAt, null, 'first confirmation is the baseline');
  assert.deepEqual(Object.values(s1.itemStates), Array(6).fill('quote_present'));
  const dump = JSON.stringify([...kvs.m.entries()]);
  assert.doesNotMatch(dump, /ADV-\d|onshore"|SAMPLE DATA|includesFamily|accountId/);
  assert.ok([...kvs.m.keys()].every((k) => /^(srcstate|srcclaim|rulever|change):/.test(k)));
});

test('403 / challenge: ONE attempt per source, no retry, last confirmed result kept and engine state unchanged', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: okFetch() });
  const before = await loadEngineState({ pack, kvs });
  now.advance(7 * HOURS);
  const f = blockedFetch();
  const out = await run({ kvs, now, fetchPage: f });
  assert.equal(f.calls.length, 2, 'exactly one call per source');
  assert.equal(out.confirmedChanges, 0);
  const after = await loadEngineState({ pack, kvs });
  assert.deepEqual(after.changes, before.changes, 'last confirmed ChangeEvents kept as they were');
  const s1 = after.sourceStates['AU500-S1'];
  assert.equal(s1.lastConfirmedAt, '2026-12-08T03:00:00.000Z');
  assert.equal(s1.lastAttemptAt, '2026-12-08T10:00:00.000Z');
  assert.deepEqual(s1.lastAttempt, { ok: false, httpStatus: 403, blocked: true, reason: 'blocked by the site, HTTP 403' });
  assert.equal(s1.lastConfirmedSha256, before.sourceStates['AU500-S1'].lastConfirmedSha256);
});

test('timeout is reported as timeout, once, and keeps last confirmed', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: okFetch() });
  now.advance(6 * HOURS);
  const f = timeoutFetch();
  await run({ kvs, now, fetchPage: f });
  assert.equal(f.calls.length, 2);
  const s = (await loadEngineState({ pack, kvs })).sourceStates['AU500-S2'];
  assert.equal(s.lastAttempt.reason, 'timeout');
  assert.equal(s.lastConfirmedAt, '2026-12-08T03:00:00.000Z');
});

test('cooldown: within 6 h no fetch at all (manual or scheduled); after 6 h allowed again', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: blockedFetch() });
  now.advance(5 * HOURS + 59 * 60 * 1000);
  const f = okFetch();
  const out = await run({ kvs, now, fetchPage: f, trigger: 'scheduled' });
  assert.equal(f.calls.length, 0);
  assert.equal(out.attempted, 0);
  assert.deepEqual(out.results.map((r) => r.skipped), ['cooldown', 'cooldown']);
  assert.equal(out.results[0].nextAllowedAt, '2026-12-08T09:00:00.000Z');
  now.advance(60 * 1000);
  assert.equal((await run({ kvs, now, fetchPage: f })).attempted, 2);
});

test('page fingerprint change after a confirmed baseline sets fingerprintChangedAt; same page does not', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: okFetch() });
  now.advance(6 * HOURS);
  await run({ kvs, now, fetchPage: okFetch() });
  assert.equal((await kvs.get(sourceStateKey('AU-500', 'AU500-S1'))).fingerprintChangedAt, null);
  now.advance(6 * HOURS);
  const changed = { ...PAGES, [pack.sources[0].url]: pageFor(`${snapshotText('AU500-S1-live')} New paragraph added by the department.`) };
  await run({ kvs, now, fetchPage: fetchCounter(async (url) => ({ ok: true, status: 200, html: changed[url], blocked: false })) });
  assert.equal((await kvs.get(sourceStateKey('AU-500', 'AU500-S1'))).fingerprintChangedAt, '2026-12-08T15:00:00.000Z');
});

test('live wording of a change disappears: event kept (last confirmed), flagged quote_missing; checklist quote state recorded', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: okFetch() });
  now.advance(6 * HOURS);
  const r1 = pack.rules[0].versions.find((v) => v.status === 'live').evidence.quote;
  const coe = pack.checklist.find((i) => i.itemId === 'coe').evidence.quote;
  const text = snapshotText('AU500-S1-live').replace(r1.slice(0, 40), 'Reworded.').replace(coe.slice(0, 40), 'Reworded.');
  const pages = { ...PAGES, [pack.sources[0].url]: pageFor(text) };
  const out = await run({ kvs, now, fetchPage: fetchCounter(async (url) => ({ ok: true, status: 200, html: pages[url], blocked: false })) });
  assert.equal(out.confirmedChanges, 4);
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  assert.equal(changes.length, 5, 'still 5 last-confirmed events');
  const c1 = changes.find((c) => c.ruleId === pack.rules[0].ruleId);
  assert.equal(c1.lastEvidenceState, 'quote_missing');
  assert.equal(c1.lastConfirmedAt, '2026-12-08T03:00:00.000Z');
  assert.equal(sourceStates['AU500-S1'].itemStates.coe, 'quote_missing');
});

test('loadEngineState migration: no source state yet -> last confirmed derived from stored ChangeEvents (Part 1 runs)', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: okFetch() });
  for (const k of [...kvs.m.keys()].filter((x) => x.startsWith('srcstate:'))) kvs.m.delete(k);
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  assert.equal(changes.length, 5);
  assert.equal(sourceStates['AU500-S1'].lastConfirmedAt, '2026-12-08T03:00:00.000Z');
  assert.equal(sourceStates['AU500-S1'].derivedFromChanges, true);
  assert.equal(sourceStates['AU500-S2'].lastConfirmedAt, null, 'S2 carries no rule, so nothing to derive');
  assert.ok(await kvs.get(changeKvsKey(changes[0].changeId)));
});

test('failureReason and nextSourceState are pure and explicit', () => {
  assert.equal(failureReason({ ok: true }), null);
  assert.equal(failureReason({ ok: false, httpStatus: 500 }), 'HTTP 500');
  assert.equal(failureReason({ ok: false, httpStatus: null, error: 'ECONNRESET' }), 'could not reach the site');
  assert.equal(failureReason({ ok: false, httpStatus: 200, error: 'empty page' }), 'page could not be read');
  assert.equal(failureReason({ ok: false, httpStatus: null, blocked: true }), 'blocked by the site');
  const s = nextSourceState({ prev: null, check: { ok: false, httpStatus: 403, blocked: true, checkedAt: 't' }, pack, source: pack.sources[0] });
  assert.equal(s.lastConfirmedAt, null);
  assert.deepEqual(s.itemStates, {});
});

test('regression (live 2026-12-08): first failed attempt after migration keeps the derived last-confirmed time', async () => {
  const kvs = memKvs();
  const now = clock();
  await run({ kvs, now, fetchPage: okFetch() });
  for (const k of [...kvs.m.keys()].filter((x) => /^src(state|claim):/.test(x))) kvs.m.delete(k); // Part 1 state: changes only
  now.advance(1 * HOURS);
  await run({ kvs, now, fetchPage: blockedFetch() });
  const s1 = (await loadEngineState({ pack, kvs })).sourceStates['AU500-S1'];
  assert.equal(s1.lastConfirmedAt, '2026-12-08T03:00:00.000Z');
  assert.equal(s1.derivedFromChanges, true);
  assert.equal(s1.lastAttempt.reason, 'blocked by the site, HTTP 403');
  // a state already written without it (as on the demo site) is repaired on read
  kvs.m.set(sourceStateKey('AU-500', 'AU500-S1'), { ...s1, lastConfirmedAt: null, derivedFromChanges: undefined });
  assert.equal((await loadEngineState({ pack, kvs })).sourceStates['AU500-S1'].lastConfirmedAt, '2026-12-08T03:00:00.000Z');
});

test('security review LOW-3: two simultaneous runs fetch each source once (claim before fetch)', async () => {
  const kvs = memKvs();
  const now = clock();
  const slow = fetchCounter(async (url) => { await new Promise((r) => setTimeout(r, 20)); return { ok: true, status: 200, html: PAGES[url], blocked: false }; });
  const [a, b] = await Promise.all([run({ kvs, now, fetchPage: slow }), run({ kvs, now, fetchPage: slow })]);
  assert.equal(slow.calls.length, 2);
  const skipped = [...a.results, ...b.results].filter((x) => x.skipped);
  assert.equal(skipped.length, 2);
});
