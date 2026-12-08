import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validatePack, validateCase, evaluatePackEvidence, detectChanges, runImpact, allEvidence, containsQuote, sha256Hex } from '../../engine/index.js';
import pack from '../au-500.pack.js';
import { getPack, listPacks, DEFAULT_PACK_ID } from '../index.js';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(path.join(appDir, p), 'utf8');
const json = JSON.parse(read('packs/au-500.json'));
const samples = JSON.parse(read('packs/au-500.sample-cases.json'));
const manifest = JSON.parse(read('packs/evidence/manifest.json'));
const snapshotText = (id) => read(`packs/evidence/${manifest.find((m) => m.snapshotId === id).file}`);

test('generated module equals packs/au-500.json and the registry serves it', () => {
  assert.deepEqual(pack, json);
  assert.equal(getPack('AU-500'), pack);
  assert.equal(getPack('NOPE'), null);
  assert.deepEqual(listPacks(), ['AU-500']);
  assert.equal(DEFAULT_PACK_ID, 'AU-500');
});

test('pack is valid', () => {
  assert.deepEqual(validatePack(pack), []);
});

test('build-pack --check: every quote verbatim in its stored official snapshot', () => {
  const out = execFileSync(process.execPath, [path.join(appDir, '..', 'tools', 'build-pack.mjs'), path.join(appDir, 'packs', 'au-500.json'), '--check'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  assert.match(out, /OK: \d+ quotes verified; generated module up to date/);
});

test('every quote is re-found in its snapshot and evidence files match the manifest hashes', () => {
  for (const m of manifest) assert.equal(sha256Hex(snapshotText(m.snapshotId)), m.sha256, m.snapshotId);
  for (const ev of allEvidence(pack)) assert.ok(containsQuote(snapshotText(ev.snapshotId), ev.quote), ev.where);
});

test('archived evidence only from the ARCHIVED SNAPSHOT; live evidence only from official pages', () => {
  for (const r of pack.rules) {
    for (const v of r.versions) {
      if (v.status === 'archived') assert.match(v.evidence.url, /^https:\/\/web\.archive\.org\//);
      else assert.match(v.evidence.url, /^https:\/\/immi\.homeaffairs\.gov\.au\//);
    }
  }
});

test('pack wording is review-only (no eligibility or outcome language)', () => {
  const words = pack.rules.flatMap((r) => [r.title, r.reviewInstruction ?? '', r.confirmationReason ?? '', ...r.checklistImpacts.map((c) => c.text)]).join(' ');
  assert.doesNotMatch(words, /\b(ineligible|eligible for|will be (granted|refused)|refus\w*|approved|your chances|probability)\b/i);
});

test('sample cases are SAMPLE DATA and valid against the case schema', () => {
  assert.equal(samples.label, 'SAMPLE DATA');
  assert.equal(samples.cases.length, 10);
  for (const c of samples.cases) {
    const v = validateCase(c.facts, { packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist });
    assert.ok(v.ok, `${c.requestKey}: ${v.errors.join()}`);
    assert.ok(!('includesFamily' in c.facts), 'D-020: legacy fact migrated');
    assert.equal(c.facts.label, 'SAMPLE DATA');
  }
});

test('offline engine run over the stored live snapshot equals the hand-written expectation', () => {
  const checks = {};
  for (const s of pack.sources) {
    const snap = pack.snapshots.find((x) => x.sourceId === s.sourceId && x.label === 'OFFICIAL SOURCE');
    const text = snapshotText(snap.snapshotId);
    checks[s.sourceId] = { sourceId: s.sourceId, ok: true, httpStatus: 200, blocked: false, text, sha256: sha256Hex(text), checkedAt: 'offline' };
  }
  const evidenceByRule = evaluatePackEvidence(pack, checks);
  const { changes, unconfirmed } = detectChanges({ pack, evidenceByRule, detectedAt: '2026-12-08T00:00:00.000Z' });
  assert.deepEqual(unconfirmed, []);
  assert.equal(changes.length, pack.rules.length);
  const out = runImpact({ pack, changes, cases: samples.cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts })) });
  for (const c of samples.cases) {
    const got = out.find((o) => o.requestKey === c.requestKey);
    assert.equal(got.matched, c.expected.matched, `${c.requestKey} case-level`);
    for (const r of got.results) assert.equal(r.matched, c.expected.rules[r.ruleId], `${c.requestKey} ${r.ruleId}`);
  }
});

test('D-020: R4 uses includesFamilyNow, R5 uses familyJoinLater; legacy includesFamily maps without guessing', () => {
  const r = (id) => pack.rules.find((x) => x.ruleId === id).appliesWhen;
  assert.deepEqual(r('AU500-R4-INCLUDE-FAMILY'), { fact: 'includesFamilyNow', op: 'eq', value: true });
  assert.deepEqual(r('AU500-R5-SUBSEQUENT-ENTRANT'), { fact: 'familyJoinLater', op: 'eq', value: true });
  assert.ok(!('includesFamily' in pack.caseSchema.facts));
  const m = pack.caseSchema.legacyFacts.includesFamily.map;
  assert.deepEqual(m.false, { includesFamilyNow: false, familyJoinLater: false });
  assert.deepEqual(m.true, { includesFamilyNow: null, familyJoinLater: null });
  assert.deepEqual(m.null, { includesFamilyNow: null, familyJoinLater: null });
});

test('checklist items: S1 only, live OFFICIAL SOURCE quote each, no document/figure fields, review-only wording', () => {
  assert.deepEqual(pack.checklist.map((i) => i.itemId), ['coe', 'english-test', 'financial-capacity', 'health-insurance', 'genuine-student', 'health-exams']);
  for (const i of pack.checklist) {
    assert.equal(i.sourceId, 'AU500-S1');
    assert.equal(i.evidence.label, 'OFFICIAL SOURCE');
    assert.ok(containsQuote(snapshotText('AU500-S1-live'), i.evidence.quote), i.itemId);
    assert.deepEqual(Object.keys(i).sort(), ['evidence', 'guidance', 'itemId', 'sourceId', 'title']);
  }
  assert.doesNotMatch(JSON.stringify(pack.checklist.map((i) => [i.title, i.guidance])), /(ineligible|eligible for|will be (granted|refused)|your chances|probability)/i);
});
