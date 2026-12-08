import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePack, quoteHash, allEvidence, ruleFacts } from '../pack.js';
import { evidenceState, evaluatePackEvidence } from '../evidence.js';
import { detectChanges, mergeChangeEvent, ruleVersionRecords, changeIdFor, CHANGE_LABEL } from '../changes.js';
import { makePack, liveCheck, SHA_NEW } from './fixture.js';

test('fixture pack is valid', () => {
  assert.deepEqual(validatePack(makePack()), []);
});

const mutate = (fn) => { const p = makePack(); fn(p); return validatePack(p); };

test('validatePack catches structural problems', () => {
  const checks = [
    [(p) => { p.packId = ''; }, /packId/],
    [(p) => { p.packVersion = '1'; }, /packVersion/],
    [(p) => { p.sources[0].url = 'http://gov.example.org/x'; }, /https/],
    [(p) => { p.allowedHosts = []; }, /allowedHosts/],
    [(p) => { p.sources = []; }, /at least one source/],
    [(p) => { p.snapshots[0].sha256 = 'x'; }, /sha256/],
    [(p) => { p.snapshots[0].sourceId = 'nope'; }, /unknown source/],
    [(p) => { p.snapshots[0].label = 'MAYBE'; }, /label: invalid/],
    [(p) => { p.rules[1].ruleId = p.rules[0].ruleId; }, /ruleId/],
    [(p) => { p.rules[0].title = ''; }, /title/],
    [(p) => { p.rules[0].sourceId = 'nope'; }, /sourceId/],
    [(p) => { p.rules[0].status = 'probably'; }, /status/],
    [(p) => { p.rules[0].severity = 'huge'; }, /severity/],
    [(p) => { delete p.rules[1].confirmationReason; }, /confirmationReason/],
    [(p) => { p.rules[0].appliesWhen = { fact: 'location', op: 'like', value: 'x' }; }, /operator/],
    [(p) => { p.rules[0].appliesWhen = { fact: 'colour', op: 'eq', value: 'x' }; }, /not in caseSchema/],
    [(p) => { p.rules[0].appliesWhen = { fact: 'location', op: 'eq', value: 'unknown' }; }, /non-unknown/],
    [(p) => { p.rules[0].appliesWhen = { fact: 'withMembers', op: 'eq', value: 'yes' }; }, /boolean/],
    [(p) => { p.rules[0].appliesWhen = { fact: 'startMonth', op: 'gte', value: '2030' }; }, /YYYY-MM/],
    [(p) => { p.rules[0].checklistImpacts = 'x'; }, /checklistImpacts/],
    [(p) => { p.rules[0].checklistImpacts = [{ itemId: '!' }]; }, /checklistImpacts\[0\]/],
    [(p) => { p.rules[0].versions = []; }, /at least one/],
    [(p) => { p.rules[0].versions[1].versionId = 'v-old'; }, /versionId/],
    [(p) => { p.rules[0].versions[1].status = 'draft'; }, /archived\|live/],
    [(p) => { p.rules[0].versions[1].effectiveFrom = '1 Jan'; }, /effectiveFrom/],
    [(p) => { p.rules[0].versions[0].status = 'live'; }, /at most one live|cannot use ARCHIVED/],
    [(p) => { p.rules[0].versions[1].status = 'archived'; }, /needs ARCHIVED SNAPSHOT/],
    [(p) => { p.rules[0].versions[1].evidence.quoteHash = 'x'; }, /quoteHash/],
    [(p) => { p.rules[0].versions[1].evidence.quote = 'short'; }, /20 characters/],
    [(p) => { p.rules[0].versions[1].evidence.snapshotId = 'nope'; }, /unknown snapshot/],
    [(p) => { p.rules[0].versions[1].evidence.url = 'https://gov.example.org/other'; }, /equal snapshot url/],
    [(p) => { p.rules[0].versions[1].evidence.url = 'nope'; }, /https URL/],
    [(p) => { p.rules[0].versions[1].evidence.capturedAt = 'x'; }, /capturedAt/],
    [(p) => { p.rules[0].versions[1].evidence.label = 'ARCHIVED SNAPSHOT'; }, /label/],
    [(p) => { p.rules[0].versions[1].evidence.label = 'GUESS'; }, /label/],
    [(p) => { p.rules[0].corroboration = [{ ...p.rules[0].versions[1].evidence, quoteHash: 'x' }]; }, /corroboration/],
    [(p) => { p.reviewNotes = [{ noteId: 'n', evidence: null }]; }, /reviewNotes/],
    [(p) => { p.rules = []; }, /at least one rule/],
    [(p) => { p.sources.push({ sourceId: 'XX-S2', url: 'https://gov.example.org/2' }); p.rules[0].sourceId = 'XX-S2'; }, /another source/],
  ];
  for (const [fn, re] of checks) {
    const errors = mutate(fn);
    assert.ok(errors.some((e) => re.test(e)), `${fn} -> ${errors.join(' | ')}`);
  }
  assert.deepEqual(validatePack(null), ['pack: must be an object']);
});

test('quoteHash is computed on normalised text', () => {
  assert.equal(quoteHash('a  ’b’ c'), quoteHash("a 'b' c"));
});

test('allEvidence and ruleFacts', () => {
  const p = makePack();
  assert.equal(allEvidence(p).length, 6);
  assert.deepEqual(ruleFacts(p.rules[1]).sort(), ['holds', 'withMembers']);
});

// ---- evidence states ----
const pack = makePack();
const [rule1] = pack.rules;
const snap = (id) => pack.snapshots.find((s) => s.snapshotId === id);
const live = rule1.versions[1];
const archived = rule1.versions[0];

test('archived version: quote_present from build-verified archived snapshot', () => {
  const s = evidenceState({ version: archived, snapshot: snap('XX-S1-arch'), check: null });
  assert.equal(s.state, 'quote_present');
  assert.equal(s.basis, 'archived-snapshot');
});

test('live: quote_present when quote found and fingerprint equal', () => {
  assert.equal(evidenceState({ version: live, snapshot: snap('XX-S1-live'), check: liveCheck() }).state, 'quote_present');
});

test('live: source_changed when quote found but fingerprint differs', () => {
  assert.equal(evidenceState({ version: live, snapshot: snap('XX-S1-live'), check: liveCheck({ sha256: 'c'.repeat(64) }) }).state, 'source_changed');
  assert.equal(evidenceState({ version: live, snapshot: undefined, check: liveCheck() }).state, 'source_changed');
});

test('live: quote_missing when page read but quote absent', () => {
  assert.equal(evidenceState({ version: live, snapshot: snap('XX-S1-live'), check: liveCheck({ text: 'Different page.' }) }).state, 'quote_missing');
});

test('live: check_failed for no check, not ok, blocked, empty or non-string text', () => {
  const s = snap('XX-S1-live');
  for (const check of [null, undefined, liveCheck({ ok: false, error: 'HTTP 500' }), liveCheck({ blocked: true }), liveCheck({ text: '' }), liveCheck({ text: null })]) {
    const r = evidenceState({ version: live, snapshot: s, check });
    assert.equal(r.state, 'check_failed', JSON.stringify(check));
    assert.ok(r.reason);
  }
});

test('evaluatePackEvidence maps every version of every rule', () => {
  const out = evaluatePackEvidence(pack, { 'XX-S1': liveCheck() });
  assert.deepEqual(Object.keys(out), ['XX-R1-LOCATION', 'XX-R2-MEMBERS', 'XX-R3-UNCHANGED']);
  assert.deepEqual(out['XX-R1-LOCATION'].map((e) => e.state), ['quote_present', 'quote_present']);
  assert.equal(evaluatePackEvidence(pack, {})['XX-R1-LOCATION'][1].state, 'check_failed');
});

// ---- change detection ----
const NOW = '2030-02-03T00:00:00.000Z';

test('detectChanges: one event per changed rule, none for unchanged quotes', () => {
  const evidenceByRule = evaluatePackEvidence(pack, { 'XX-S1': liveCheck() });
  const { changes, unconfirmed } = detectChanges({ pack, evidenceByRule, detectedAt: NOW });
  assert.deepEqual(changes.map((c) => c.ruleId), ['XX-R1-LOCATION', 'XX-R2-MEMBERS']);
  assert.deepEqual(unconfirmed, []);
  const c = changes[0];
  assert.equal(c.fromVersion, 'v-old');
  assert.equal(c.toVersion, 'v-new');
  assert.equal(c.effectiveFrom, '2030-01-01');
  assert.equal(c.label, CHANGE_LABEL);
  assert.equal(c.detectedAt, NOW);
  assert.equal(c.evidence.from.label, 'ARCHIVED SNAPSHOT');
  assert.equal(c.evidence.to.label, 'OFFICIAL SOURCE');
  assert.equal(c.changeId, changeIdFor('XX-TEST', 'XX-R1-LOCATION', 'v-old', 'v-new'));
  assert.match(c.changeId, /^chg-[0-9a-f]{16}$/);
  assert.equal(changes[1].ruleStatus, 'needs_counsellor_confirmation');
});

test('detectChanges is deterministic (same ids on re-run)', () => {
  const e = evaluatePackEvidence(pack, { 'XX-S1': liveCheck() });
  const a = detectChanges({ pack, evidenceByRule: e, detectedAt: NOW }).changes.map((c) => c.changeId);
  const b = detectChanges({ pack, evidenceByRule: e, detectedAt: '2031-01-01T00:00:00Z' }).changes.map((c) => c.changeId);
  assert.deepEqual(a, b);
});

test('detectChanges: no event when the live quote is not confirmed', () => {
  for (const check of [liveCheck({ text: 'nothing here' }), liveCheck({ ok: false, error: 'HTTP 503' }), undefined]) {
    const e = evaluatePackEvidence(pack, check ? { 'XX-S1': check } : {});
    const { changes, unconfirmed } = detectChanges({ pack, evidenceByRule: e, detectedAt: NOW });
    assert.equal(changes.length, 0);
    assert.equal(unconfirmed.length, 2);
    assert.ok(['quote_missing', 'check_failed'].includes(unconfirmed[0].evidenceState));
  }
  const { unconfirmed } = detectChanges({ pack, evidenceByRule: {}, detectedAt: NOW });
  assert.equal(unconfirmed[0].evidenceState, 'check_failed');
});

test('detectChanges: source_changed still confirms the change', () => {
  const e = evaluatePackEvidence(pack, { 'XX-S1': liveCheck({ sha256: 'd'.repeat(64) }) });
  const { changes } = detectChanges({ pack, evidenceByRule: e, detectedAt: NOW });
  assert.equal(changes.length, 2);
  assert.equal(changes[0].evidenceState, 'source_changed');
});

test('detectChanges: rules with only one version or no archived version are skipped', () => {
  const p = makePack();
  p.rules[0].versions = [p.rules[0].versions[1]];
  p.rules[1].versions = [p.rules[1].versions[0]];
  const e = evaluatePackEvidence(p, { 'XX-S1': liveCheck() });
  assert.deepEqual(detectChanges({ pack: p, evidenceByRule: e, detectedAt: NOW }).changes, []);
});

test('detectChanges: compares the latest archived version', () => {
  const p = makePack();
  const older = structuredClone(p.rules[0].versions[0]);
  older.versionId = 'v-older';
  older.evidence.capturedAt = '2029-01-01T00:00:00Z';
  p.rules[0].versions.unshift(older);
  p.rules[0].versions[1].effectiveFrom = '2029-06-01';
  const e = evaluatePackEvidence(p, { 'XX-S1': liveCheck() });
  assert.equal(detectChanges({ pack: p, evidenceByRule: e, detectedAt: NOW }).changes[0].fromVersion, 'v-old');
});

test('mergeChangeEvent keeps the first detectedAt (idempotent)', () => {
  const e = evaluatePackEvidence(pack, { 'XX-S1': liveCheck() });
  const first = detectChanges({ pack, evidenceByRule: e, detectedAt: NOW }).changes[0];
  const again = detectChanges({ pack, evidenceByRule: e, detectedAt: '2030-03-01T00:00:00Z' }).changes[0];
  const merged = mergeChangeEvent(first, again);
  assert.equal(merged.detectedAt, NOW);
  assert.equal(merged.lastConfirmedAt, '2030-03-01T00:00:00Z');
  assert.equal(mergeChangeEvent(null, again), again);
  assert.equal(mergeChangeEvent({ changeId: 'other' }, again), again);
});

test('ruleVersionRecords: one keyed record per version, public data only', () => {
  const e = evaluatePackEvidence(pack, { 'XX-S1': liveCheck() });
  const recs = ruleVersionRecords({ pack, evidenceByRule: e });
  assert.equal(recs.length, 6);
  assert.equal(recs[1].key, 'rulever:XX-TEST:XX-R1-LOCATION:v-new');
  assert.equal(recs[1].record.lastEvidenceState, 'quote_present');
  assert.deepEqual(Object.keys(recs[1].record).sort(), ['capturedAt', 'effectiveFrom', 'label', 'lastCheckedAt', 'lastEvidenceState', 'packId', 'packVersion', 'quoteHash', 'ruleId', 'sourceUrl', 'status', 'versionId']);
  assert.equal(ruleVersionRecords({ pack, evidenceByRule: {} })[0].record.lastEvidenceState, null);
  assert.equal(SHA_NEW.length, 64);
});

test('ARCHIVED SNAPSHOT snapshots need archivedAt, and change evidence carries it', () => {
  const p = makePack();
  delete p.snapshots[0].archivedAt;
  assert.ok(validatePack(p).some((e) => /archivedAt/.test(e)));
  const e = evaluatePackEvidence(pack, { 'XX-S1': liveCheck() });
  const c = detectChanges({ pack, evidenceByRule: e, detectedAt: NOW }).changes[0];
  assert.equal(c.evidence.from.archivedAt, '2029-11-30T00:00:00Z');
  assert.equal(c.evidence.to.archivedAt, null);
});
