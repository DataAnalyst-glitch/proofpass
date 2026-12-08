import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveCaseFacts, saveChecklistItem, checkSource, toCaseRecords, readStoredCase, CASE_PROPERTY } from '../impact-core.js';
import { pack, samples } from './helpers.js';

const facts = (key) => {
  const { pack: p, label, checklist, ...f } = samples.cases.find((c) => c.requestKey === key).facts;
  return f;
};
const store = (initial = {}) => {
  const m = new Map(Object.entries(initial));
  const puts = [];
  return {
    m, puts,
    getProperty: async (k) => (m.has(k) ? { ok: true, status: 200, value: structuredClone(m.get(k)) } : { ok: false, status: 404, value: null }),
    putProperty: async (k, v) => { puts.push([k, v]); m.set(k, structuredClone(v)); return { ok: true, status: 200 }; },
  };
};

test('saveCaseFacts writes the clean value and keeps the stored label + checklist', async () => {
  const s = store({ 'ADV-5': samples.cases[4].facts });
  const r = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: { ...facts('ADV-5'), familyJoinLater: false }, ...s });
  assert.equal(r.saved, true);
  const [key, value] = s.puts[0];
  assert.equal(key, 'ADV-5');
  assert.equal(value.familyJoinLater, false);
  assert.equal(value.label, 'SAMPLE DATA');
  assert.deepEqual(value.checklist, samples.cases[4].facts.checklist);
});

test('saveCaseFacts on a request with no property yet creates it (no label, no checklist)', async () => {
  const s = store();
  const r = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-11', facts: facts('ADV-1'), ...s });
  assert.equal(r.saved, true);
  assert.ok(!('label' in s.puts[0][1]) && !('checklist' in s.puts[0][1]));
});

test('saveCaseFacts migrates a legacy stored value (D-020) and refuses bad input', async () => {
  const legacy = { pack: 'AU-500', applicationLocation: 'offshore', currentVisa: 'none', includesFamily: false, intakeMonth: null, coeStatus: 'unknown', englishTestStatus: 'unknown', label: 'SAMPLE DATA' };
  const s = store({ 'ADV-3': legacy });
  assert.equal((await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-3', facts: facts('ADV-3'), ...s })).saved, true);
  assert.equal(s.puts[0][1].label, 'SAMPLE DATA', 'label survived migration');
  const bad = [
    [{ requestKey: 'nope' }, /Invalid request key/],
    [{ requestKey: 'XYZ-1' }, /not in this project/],
    [{ facts: { ...facts('ADV-1'), includesFamily: true } }, /Invalid case facts/],
    [{ facts: { ...facts('ADV-1'), studentName: 'x' } }, /Invalid case facts/],
    [{ facts: { ...facts('ADV-1'), label: 'SAMPLE DATA' } }, /Invalid case facts/],
    [{ facts: { ...facts('ADV-1'), checklist: {} } }, /Invalid case facts/],
    [{ facts: null }, /Invalid case facts/],
  ];
  for (const [over, re] of bad) {
    const t = store();
    const r = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-1', facts: facts('ADV-1'), ...t, ...over });
    assert.match(r.error, re);
    assert.equal(t.puts.length, 0);
  }
  const denied = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-1', facts: facts('ADV-1'), getProperty: async () => ({ ok: false, status: 404 }), putProperty: async () => ({ ok: false, status: 403 }) });
  assert.match(denied.error, /HTTP 403/);
  const readDenied = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-1', facts: facts('ADV-1'), getProperty: async () => ({ ok: false, status: 403 }), putProperty: async () => assert.fail('no write') });
  assert.match(readDenied.error, /read \(HTTP 403\)/);
});

test('saveChecklistItem: transitions with server time; verifiedAt only when verified; facts untouched', async () => {
  const s = store({ 'ADV-1': samples.cases[0].facts });
  const now = () => '2026-12-08T09:00:00.000Z';
  for (const [status, verifiedAt] of [['collected', null], ['verified_by_counsellor', '2026-12-08T09:00:00.000Z'], ['not_started', null]]) {
    const r = await saveChecklistItem({ pack, projectKey: 'ADV', requestKey: 'ADV-1', itemId: 'financial-capacity', status, now, ...s });
    assert.deepEqual(r, { saved: true, requestKey: 'ADV-1', itemId: 'financial-capacity', entry: { status, updatedAt: '2026-12-08T09:00:00.000Z', verifiedAt } });
  }
  const stored = s.m.get('ADV-1');
  assert.equal(stored.applicationLocation, 'offshore');
  assert.deepEqual(stored.checklist.coe, samples.cases[0].facts.checklist.coe);
});

test('saveChecklistItem refuses unknown item/status, missing or invalid facts, other project', async () => {
  const now = () => '2026-12-08T09:00:00.000Z';
  const s = store({ 'ADV-1': samples.cases[0].facts, 'ADV-2': { pack: 'AU-500', junk: 1 } });
  const cases = [
    [{ itemId: 'passport-scan' }, /Unknown checklist item/],
    [{ status: 'approved' }, /invalid checklist status/],
    [{ requestKey: 'ADV-99' }, /Save the case facts first/],
    [{ requestKey: 'ADV-2' }, /invalid; correct them first/],
    [{ requestKey: 'OTHER-1' }, /not in this project/],
  ];
  for (const [over, re] of cases) {
    const r = await saveChecklistItem({ pack, projectKey: 'ADV', requestKey: 'ADV-1', itemId: 'coe', status: 'collected', now, ...s, ...over });
    assert.match(r.error, re);
  }
  assert.equal(s.puts.length, 0);
});

test('toCaseRecords keeps key + property only; readStoredCase migrates or rejects', () => {
  const recs = toCaseRecords({ issues: [{ key: 'ADV-1', fields: { summary: 'secret' }, properties: { [CASE_PROPERTY]: { a: 1 } } }, { key: 'bad key' }, { key: 'ADV-2' }] });
  assert.deepEqual(recs, [{ requestKey: 'ADV-1', facts: { a: 1 }, receipts: null, studentUpdates: null }, { requestKey: 'ADV-2', facts: null, receipts: null, studentUpdates: null }]);
  assert.equal(toCaseRecords(null).length, 0);
  assert.equal(readStoredCase(pack, null), null);
  assert.equal(readStoredCase(pack, { pack: 'AU-500' }), null);
  const { includesFamilyNow, familyJoinLater, ...rest } = samples.cases[0].facts;
  const migrated = readStoredCase(pack, { ...rest, includesFamily: true });
  assert.equal(migrated.includesFamilyNow, null, 'true cannot say now or later: unknown, never guessed');
  assert.equal(migrated.familyJoinLater, null);
  assert.equal(readStoredCase(pack, { ...rest, includesFamily: false }).familyJoinLater, false);
});

test('checkSource: allowlist, non-200, blocked, oversized, empty, network error', async () => {
  const src = pack.sources[0];
  const now = () => 't';
  const run = (page, host = 'immi.homeaffairs.gov.au') => checkSource(src, { fetchPage: async () => (page instanceof Error ? Promise.reject(page) : page), allowedHost: host, now });
  assert.equal((await run({}, 'evil.example')).error, 'host not allowlisted');
  assert.equal((await run({ ok: false, status: 500, html: '' })).httpStatus, 500);
  assert.equal((await run({ ok: true, status: 200, html: 'x', blocked: true })).blocked, true);
  assert.match((await run({ ok: true, status: 200, html: 'x'.repeat(3_000_001) })).error, /too large/);
  assert.equal((await run({ ok: true, status: 200, html: '<main></main>' })).error, 'empty page');
  assert.equal((await run(new Error('boom'))).error, 'boom');
  const ok = await run({ ok: true, status: 200, html: '<main>Hello official page</main>' });
  assert.equal(ok.ok, true);
  assert.match(ok.sha256, /^[0-9a-f]{64}$/);
});

test('security review MEDIUM: correcting facts on an INVALID stored record keeps the label and every valid checklist entry', async () => {
  const good = samples.cases[4].facts; // ADV-5: SAMPLE DATA + verified items
  const { applicationLocation, ...missingOne } = good; // stored record invalid (a fact missing)
  const broken = { ...missingOne, checklist: { ...good.checklist, 'not-an-item': { status: 'collected', updatedAt: '2026-01-01T00:00:00.000Z', verifiedAt: null } } };
  const s = store({ 'ADV-5': broken });
  const r = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: facts('ADV-5'), ...s });
  assert.equal(r.saved, true);
  const [, value] = s.puts[0];
  assert.equal(value.label, 'SAMPLE DATA');
  assert.deepEqual(value.checklist, good.checklist);
  // an invalid label is dropped, never written back
  const s2 = store({ 'ADV-5': { ...broken, label: 'REAL STUDENT' } });
  const r2 = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: facts('ADV-5'), ...s2 });
  assert.equal(r2.saved, true);
  assert.equal('label' in s2.puts[0][1], false);
});
