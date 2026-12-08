import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runImpactCheck, saveCaseFacts, checkSource, toCaseRecords, changeKvsKey, CASE_PROPERTY, PREVIEW_LABEL } from '../impact-core.js';
import pack from '../../packs/au-500.pack.js';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const samples = JSON.parse(readFileSync(path.join(appDir, 'packs', 'au-500.sample-cases.json'), 'utf8'));
// Rebuild an HTML page whose searchable text equals the stored live snapshot text.
const pageFor = (snapshotId) => `<html><body><main>${readFileSync(path.join(appDir, 'packs', 'evidence', `${snapshotId}.txt`), 'utf8').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</main></body></html>`;
const PAGES = { [pack.sources[0].url]: pageFor('AU500-S1-live'), [pack.sources[1].url]: pageFor('AU500-S2-live') };

const memKvs = () => {
  const m = new Map();
  return { m, get: async (k) => m.get(k), set: async (k, v) => { m.set(k, structuredClone(v)); } };
};
let tick = 0;
const now = () => `2026-12-08T00:00:0${tick++ % 10}.000Z`;
const search = (cases) => async () => ({ issues: cases.map((c) => ({ key: c.requestKey, fields: { summary: 'SAMPLE DATA – x' }, properties: c.facts ? { [CASE_PROPERTY]: c.facts } : {} })) });
const okFetch = async (url) => ({ ok: true, status: 200, html: PAGES[url], blocked: false });
const deps = (over = {}) => ({ pack, projectKey: 'ADV', fetchPage: okFetch, allowedHost: 'immi.homeaffairs.gov.au', kvs: memKvs(), searchCases: search(samples.cases), now, ...over });

test('runImpactCheck: actual == expected for every SAMPLE case and rule', async () => {
  const logs = [];
  const out = await runImpactCheck(deps({ log: (l) => logs.push(l) }));
  assert.equal(out.label, PREVIEW_LABEL);
  assert.equal(out.changes.length, 5);
  assert.deepEqual(out.unconfirmed, []);
  for (const c of samples.cases) {
    const got = out.cases.find((x) => x.requestKey === c.requestKey);
    assert.equal(got.matched, c.expected.matched, c.requestKey);
    for (const r of got.results) assert.equal(r.matched, c.expected.rules[r.ruleId], `${c.requestKey} ${r.ruleId}`);
  }
  assert.deepEqual(out.counts, { cases: 10, matched: 5, unknown: 2 });
  assert.match(logs[0], /changes=5 unconfirmed=0 cases=10 matched=5 unknown=2/);
  assert.doesNotMatch(JSON.stringify(out), /SAMPLE DATA – x/); // summaries never returned
});

test('only public pack data is persisted (no request keys or facts in KVS)', async () => {
  const d = deps();
  await runImpactCheck(d);
  const keys = [...d.kvs.m.keys()];
  assert.equal(keys.filter((k) => k.startsWith('change:')).length, 5);
  assert.equal(keys.filter((k) => k.startsWith('rulever:AU-500:')).length, 10);
  const dump = JSON.stringify([...d.kvs.m.values()]);
  assert.doesNotMatch(dump, /ADV-\d|onshore"|SAMPLE DATA|includesFamily/);
});

test('re-running is idempotent: same change ids, first detectedAt kept', async () => {
  const d = deps();
  const a = await runImpactCheck(d);
  const b = await runImpactCheck(d);
  assert.deepEqual(a.changes.map((c) => c.changeId), b.changes.map((c) => c.changeId));
  assert.deepEqual(a.changes.map((c) => c.detectedAt), b.changes.map((c) => c.detectedAt));
  const stored = await d.kvs.get(changeKvsKey(a.changes[0].changeId));
  assert.notEqual(stored.lastConfirmedAt, stored.detectedAt);
});

test('blocked or failed fetch: no change events, every rule unconfirmed, cases not matched', async () => {
  for (const fetchPage of [async () => ({ ok: false, status: 403, html: '', blocked: true }), async () => { throw new Error('timeout after 10000 ms'); }]) {
    const out = await runImpactCheck(deps({ fetchPage }));
    assert.equal(out.changes.length, 0);
    assert.equal(out.unconfirmed.length, 5);
    assert.ok(out.unconfirmed.every((u) => u.evidenceState === 'check_failed'));
    assert.ok(out.cases.every((c) => c.matched === false));
  }
});

test('page changed so a live quote is gone -> that rule is unconfirmed (quote_missing)', async () => {
  const fetchPage = async (url) => ({ ok: true, status: 200, blocked: false, html: url === pack.sources[0].url ? '<main>Page rewritten entirely.</main>' : PAGES[url] });
  const out = await runImpactCheck(deps({ fetchPage }));
  assert.equal(out.changes.length, 0);
  assert.ok(out.unconfirmed.every((u) => u.evidenceState === 'quote_missing'));
});

test('missing project key is refused', async () => {
  assert.ok((await runImpactCheck(deps({ projectKey: undefined }))).error);
  assert.ok((await runImpactCheck(deps({ projectKey: 'adv' }))).error);
});

test('preview rows: matched/unknown rows carry evidence links; unmatched cases get one row', async () => {
  const out = await runImpactCheck(deps());
  const adv1 = out.rows.filter((r) => r.requestKey === 'ADV-1');
  assert.equal(adv1.length, 1);
  assert.equal(adv1[0].matched, false);
  const adv7 = out.rows.find((r) => r.requestKey === 'ADV-7');
  assert.equal(adv7.matched, 'unknown');
  assert.deepEqual(adv7.missingFacts, ['applicationLocation']);
  const adv2 = out.rows.find((r) => r.requestKey === 'ADV-2' && r.ruleId === 'AU500-R1-ONSHORE-LODGEMENT');
  assert.equal(adv2.why, 'applicationLocation eq onshore');
  assert.match(adv2.evidence.liveUrl, /^https:\/\/immi\.homeaffairs\.gov\.au\//);
  assert.match(adv2.evidence.archivedUrl, /^https:\/\/web\.archive\.org\//);
  assert.equal(adv2.evidence.archivedLabel, 'ARCHIVED SNAPSHOT');
  const adv4r3 = out.rows.find((r) => r.requestKey === 'ADV-4' && r.ruleId === 'AU500-R3-CURRENT-VISA-LIST');
  assert.equal(adv4r3.needsCounsellorConfirmation, true);
});

test('cases without a property and with invalid properties are unknown, never matched', async () => {
  const out = await runImpactCheck(deps({ searchCases: search([{ requestKey: 'ADV-11', facts: null }, { requestKey: 'ADV-12', facts: { pack: 'AU-500', email: 'a@b.c' } }]) }));
  assert.deepEqual(out.cases.map((c) => c.matched), ['unknown', 'unknown']);
  const invalidRow = out.rows.find((r) => r.requestKey === 'ADV-12');
  assert.equal(invalidRow.caseFactsStatus, 'invalid');
});

test('checkSource refuses hosts outside the allowlist and empty pages', async () => {
  const r = await checkSource({ sourceId: 'X', url: 'https://evil.example.com/x' }, { fetchPage: okFetch, allowedHost: 'immi.homeaffairs.gov.au', now });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'host not allowlisted');
  const e = await checkSource(pack.sources[0], { fetchPage: async () => ({ ok: true, status: 200, html: '<main></main>' }), allowedHost: 'immi.homeaffairs.gov.au', now });
  assert.equal(e.ok, false);
  assert.equal(e.error, 'empty page');
});

test('toCaseRecords drops malformed keys and caps the count', () => {
  const issues = [{ key: 'bad' }, { key: 'ADV-1', properties: {} }, ...Array.from({ length: 60 }, (_, i) => ({ key: `ADV-${i + 2}` }))];
  const recs = toCaseRecords({ issues });
  assert.equal(recs.length, 50);
  assert.equal(recs[0].requestKey, 'ADV-1');
  assert.equal(recs[0].facts, null);
  assert.deepEqual(toCaseRecords(null), []);
});

// ---- saveCaseFacts (explicit counsellor action) ----
const good = samples.cases[1].facts;
test('saveCaseFacts validates and writes the clean value only', async () => {
  const calls = [];
  const putProperty = async (k, v) => { calls.push([k, v]); return { ok: true, status: 200 }; };
  const r = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-2', facts: good, putProperty });
  assert.equal(r.saved, true);
  assert.deepEqual(calls, [['ADV-2', good]]);
});

test('saveCaseFacts refuses bad key, other project, invalid or PII facts, and reports Jira errors', async () => {
  const calls = [];
  const putProperty = async () => { calls.push(1); return { ok: false, status: 403 }; };
  assert.ok((await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-0', facts: good, putProperty })).error);
  assert.ok((await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'OTH-2', facts: good, putProperty })).error);
  const pii = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-2', facts: { ...good, passportNumber: 'X1' }, putProperty });
  assert.match(pii.errors.join(), /personal data/);
  assert.equal(calls.length, 0);
  const denied = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-2', facts: good, putProperty });
  assert.match(denied.error, /HTTP 403/);
});

test('preview rows show when the page was ARCHIVED (Wayback timestamp), not when it was captured', async () => {
  const out = await runImpactCheck(deps());
  const row = out.rows.find((r) => r.requestKey === 'ADV-2');
  assert.equal(row.evidence.archivedAt, '2026-09-15T08:35:37Z');
});

test('checkSource refuses oversized or non-string bodies before parsing (check_failed)', async () => {
  const { MAX_HTML_CHARS } = await import('../../engine/text.js');
  for (const html of ['x'.repeat(MAX_HTML_CHARS + 1), undefined]) {
    const r = await checkSource(pack.sources[0], { fetchPage: async () => ({ ok: true, status: 200, html }), allowedHost: 'immi.homeaffairs.gov.au', now });
    assert.equal(r.ok, false);
    assert.equal(r.error, 'page too large or unreadable');
  }
});
