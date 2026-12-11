// Counsellor hand verification (Phase 3, D-050).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleVersionHash, quotesToCheck, handVerifiedView, handVerifiedSentence, handKey, HAND_VALID_DAYS } from '../hand-verify.js';
import { sourcesFromStates, findPii } from '../copilot.js';
import { makeDeskHandlers } from '../../resolvers/desk-core.js';
import { makeActions } from '../../actions/action-core.js';
import { runLiveCheck } from '../../resolvers/live-check.js';
import { AGENT_PERMISSION, NOT_AGENT } from '../guard.js';
import { pack, samples, memKvs, clock, okFetch, s1BlockedS2Ok, searchResponse, HOURS } from '../../resolvers/__tests__/helpers.js';

const S1 = pack.sources[0].sourceId;
const S2 = pack.sources[1].sourceId;
const ctx = { extension: { project: { key: 'ADV' } } };

const rig = ({ agent = true, admin = false } = {}) => {
  const kvs = memKvs();
  const now = clock('2026-12-11T03:00:00.000Z');
  const logs = [];
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse(samples.cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts }))),
    projectExists: async () => true,
    isSiteAdmin: async () => admin,
  };
  const h = makeDeskHandlers({ pack, kvs, now, log: (l) => logs.push(l), fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira, confluence: {} });
  return { h, kvs, now, logs, jira };
};

test('the hash covers the current quotes of the source and changes when a quote or version changes', () => {
  const q = quotesToCheck(pack, S1);
  assert.ok(q.length >= 1 && q.every((x) => x.quote.length > 10));
  assert.equal(ruleVersionHash(pack, S1), ruleVersionHash(pack, S1));
  assert.match(ruleVersionHash(pack, S1), /^[0-9a-f]{16}$/);
  const changed = structuredClone(pack);
  changed.rules.find((r) => r.sourceId === S1).versions.at(-1).evidence.quoteHash = 'f'.repeat(64);
  assert.notEqual(ruleVersionHash(changed, S1), ruleVersionHash(pack, S1));
  const bumped = structuredClone(pack);
  bumped.rules.find((r) => r.sourceId === S1).versions.at(-1).versionId = 'v2027-01-01';
  assert.notEqual(ruleVersionHash(bumped, S1), ruleVersionHash(pack, S1));
});

test('an agent records a check: stored with sourceId, hash, time and result ONLY (no name, no account id)', async () => {
  const { h, kvs, logs } = rig();
  const info = await h.getHandCheckInfo({ context: ctx, payload: { sourceId: S1 } });
  assert.equal(info.ruleVersionHash, ruleVersionHash(pack, S1));
  assert.ok(info.quotes.length >= 1);
  const r = await h.recordHandCheck({ context: ctx, payload: { sourceId: S1, result: 'present', ruleVersionHash: info.ruleVersionHash } });
  assert.equal(r.ok, true);
  assert.equal(r.lastHandVerified.state, 'valid');
  const stored = await kvs.get(handKey(S1));
  assert.deepEqual(Object.keys(stored).sort(), ['checkedAt', 'result', 'ruleVersionHash', 'sourceId']);
  assert.equal(stored.checkedAt, '2026-12-11T03:00:00.000Z');
  assert.ok(!JSON.stringify([stored, logs]).includes('accountId'));
});

test('permission: a non-agent cannot read the wording or record; a non-admin cannot clear', async () => {
  const na = rig({ agent: false });
  assert.deepEqual(await na.h.recordHandCheck({ context: ctx, payload: { sourceId: S1, result: 'present', ruleVersionHash: ruleVersionHash(pack, S1) } }), NOT_AGENT);
  assert.deepEqual(await na.h.getHandCheckInfo({ context: ctx, payload: { sourceId: S1 } }), NOT_AGENT);
  assert.equal(await na.kvs.get(handKey(S1)), undefined);
  const agent = rig({ admin: false });
  await agent.h.recordHandCheck({ context: ctx, payload: { sourceId: S1, result: 'present', ruleVersionHash: ruleVersionHash(pack, S1) } });
  assert.equal((await agent.h.clearHandCheck({ context: ctx, payload: { sourceId: S1 } })).code, 'not_admin');
  assert.ok(await agent.kvs.get(handKey(S1)));
});

test('validation: unknown source, bad result, stale hash are refused and nothing is stored', async () => {
  const { h, kvs } = rig();
  const run = (p) => h.recordHandCheck({ context: ctx, payload: p });
  assert.equal((await run({ sourceId: 'NOPE', result: 'present', ruleVersionHash: 'x' })).code, 'invalid');
  assert.equal((await run({ sourceId: S1, result: 'maybe', ruleVersionHash: ruleVersionHash(pack, S1) })).code, 'invalid');
  assert.equal((await run({ sourceId: S1, result: 'present', ruleVersionHash: 'deadbeefdeadbeef' })).code, 'rule_changed');
  assert.equal(await kvs.get(handKey(S1)), undefined);
});

test('expiry after 7 days and invalidation by a rule-version hash change; clear (admin) removes the record', async () => {
  const { h, kvs, now } = rig({ admin: true });
  await h.recordHandCheck({ context: ctx, payload: { sourceId: S1, result: 'present', ruleVersionHash: ruleVersionHash(pack, S1) } });
  const state = async () => (await h.getDesk({ context: ctx })).sources.find((s) => s.sourceId === S1).lastHandVerified?.state ?? null;
  assert.equal(await state(), 'valid');
  now.advance((HAND_VALID_DAYS * 24 - 1) * HOURS);
  assert.equal(await state(), 'valid');
  now.advance(2 * HOURS);
  assert.equal(await state(), 'expired');
  // invalidation: same record, a pack whose current wording differs
  const rec = await kvs.get(handKey(S1));
  const changed = structuredClone(pack);
  changed.rules.find((r) => r.sourceId === S1).versions.at(-1).evidence.quoteHash = 'a'.repeat(64);
  assert.equal(handVerifiedView({ ...rec, checkedAt: '2026-12-11T03:00:00.000Z' }, { pack: changed, sourceId: S1, now: '2026-12-11T04:00:00.000Z' }).state, 'invalidated');
  assert.equal((await h.clearHandCheck({ context: ctx, payload: { sourceId: S1 } })).ok, true);
  assert.equal(await state(), null);
});

test('the sentence is written by code, says "manual check", and "live" only appears negated', () => {
  const v = (state, result) => ({ state, result, checkedAt: '2026-12-11T03:00:00.000Z' });
  assert.equal(handVerifiedSentence(v('valid', 'present')), 'Checked by a counsellor on 2026-12-11. The quoted wording was present on the official page. This is a manual check, not an automated live check.');
  for (const s of [v('valid', 'present'), v('valid', 'not_present'), v('expired', 'present'), v('invalidated', 'present')].map(handVerifiedSentence)) {
    assert.match(s, /manual check, not an automated live check/);
    assert.equal((s.match(/live/g) ?? []).length, 1);
  }
  assert.match(handVerifiedSentence(v('expired', 'present')), /older than 7 days/);
  assert.match(handVerifiedSentence(v('valid', 'not_present')), /NOT found/);
  assert.equal(handVerifiedSentence(null), null);
});

test('agent output: the hand check is its OWN field; latestLiveCheck and lastConfirmed stay exactly as before (D-039); not PII', async () => {
  const kvs = memKvs();
  const now = clock('2026-12-11T03:00:00.000Z');
  await runLiveCheck({ pack, fetchPage: s1BlockedS2Ok(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  const jira = { getMyPermissions: async () => ({}), getIssue: async () => ({ ok: false }), searchCases: async () => searchResponse([]), projectExists: async () => true };
  const mk = () => makeActions({ pack, kvs, jira, now: () => new Date(now()), log: () => {}, logError: () => {} });
  const before = await mk().getOfficialSources({}, {});
  const b1 = before.sources.find((s) => s.sourceId === S1);
  assert.equal(b1.lastHandVerified, null);
  await kvs.set(handKey(S1), { sourceId: S1, ruleVersionHash: ruleVersionHash(pack, S1), checkedAt: '2026-12-10T10:00:00.000Z', result: 'present' });
  const after = await mk().getOfficialSources({}, {});
  const a1 = after.sources.find((s) => s.sourceId === S1);
  assert.deepEqual(a1.latestLiveCheck, b1.latestLiveCheck);
  assert.deepEqual(a1.lastConfirmed, b1.lastConfirmed);
  assert.equal(a1.label, b1.label);
  assert.equal(a1.lastHandVerified.state, 'valid');
  assert.equal(a1.lastHandVerified.manualCheck, true);
  assert.ok(a1.statusSentence.startsWith(b1.statusSentence));
  assert.ok(a1.statusSentence.endsWith('Checked by a counsellor on 2026-12-10. The quoted wording was present on the official page. This is a manual check, not an automated live check.'));
  assert.equal(after.sources.find((s) => s.sourceId === S2).lastHandVerified, null);
  assert.deepEqual(findPii(JSON.stringify(after)), []);
});

test('sourcesFromStates without hand records is unchanged (no hand field content, same sentences)', () => {
  const out = sourcesFromStates({}, new Date('2026-12-11T00:00:00Z'));
  for (const s of out.sources) assert.equal(s.lastHandVerified, null);
});
