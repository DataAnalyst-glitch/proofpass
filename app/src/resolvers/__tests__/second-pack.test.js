// Second-pack proof (D-043): a FAKE country pack ("Testland", test directory only) runs through the UNCHANGED engine,
// live check, Desk model, official-source output and student draft. No engine, resolver or UI file knows this pack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePack, quoteHash } from '../../engine/index.js';
import { runLiveCheck, loadEngineState } from '../live-check.js';
import { buildDesk } from '../../domain/desk-model.js';
import { sourcesFromStates } from '../../domain/copilot.js';
import { buildStudentDraft } from '../../domain/student-update.js';
import { memKvs, clock, pageFor, fetchCounter } from './helpers.js';

const HOST = 'gov.testland.example';
const URL_LIVE = `https://${HOST}/study/visa`;
const URL_OLD = `https://archive.testland.example/web/20260101/${URL_LIVE}`;
const OLD = 'Students may apply from inside or outside Testland.';
const NEW = 'From 1 March 2027, students must apply from outside Testland.';
const ev = (snapshotId, url, quote, label) => ({ snapshotId, url, quote, quoteHash: quoteHash(quote), capturedAt: '2026-12-01T00:00:00.000Z', label });

const fakePack = () => ({
  packId: 'XT-100', packVersion: '0.1.0', title: 'Testland study visa (fake test pack)', jurisdiction: 'XT', label: 'OFFICIAL SOURCE',
  allowedHosts: [HOST],
  caseSchema: { facts: { applyFrom: { type: 'enum', values: ['inside', 'outside', 'unknown'], label: 'Apply from', description: 'Where the student will apply from', valueLabels: { inside: 'inside Testland', outside: 'outside Testland', unknown: 'not recorded yet' } } } },
  sources: [{ sourceId: 'XT100-S1', title: 'Testland study visa', owner: 'Testland Immigration', url: URL_LIVE }],
  snapshots: [
    { snapshotId: 'XT100-S1-old', sourceId: 'XT100-S1', url: URL_OLD, label: 'ARCHIVED SNAPSHOT', archivedAt: '2026-01-01T00:00:00.000Z', capturedAt: '2026-12-01T00:00:00.000Z', sha256: 'a'.repeat(64), parserVersion: 'p1-text-v2' },
    { snapshotId: 'XT100-S1-live', sourceId: 'XT100-S1', url: URL_LIVE, label: 'OFFICIAL SOURCE', capturedAt: '2026-12-01T00:00:00.000Z', sha256: 'b'.repeat(64), parserVersion: 'p1-text-v2' },
  ],
  reviewNotes: [],
  checklist: [],
  rules: [{
    ruleId: 'XT100-R1-APPLY-FROM', title: 'Review where the student applies from', sourceId: 'XT100-S1', status: 'verified', severity: 'high',
    appliesWhen: { fact: 'applyFrom', op: 'eq', value: 'inside' },
    checklistImpacts: [{ itemId: 'confirm-apply-from', text: 'Counsellor to confirm where the student applies from' }],
    versions: [
      { versionId: 'v-old', status: 'archived', effectiveFrom: null, evidence: ev('XT100-S1-old', URL_OLD, OLD, 'ARCHIVED SNAPSHOT') },
      { versionId: 'v-new', status: 'live', effectiveFrom: '2027-03-01', evidence: ev('XT100-S1-live', URL_LIVE, NEW, 'OFFICIAL SOURCE') },
    ],
  }],
  studentUpdate: {
    disclaimer: 'This is an update from your counsellor, not a visa decision.',
    variants: {
      english: { language: 'en', title: 'Update from your counsellor', intro: 'This is an update about your request {requestKey}.', reviewedHeading: 'Your counsellor has reviewed:', nothingReviewed: 'Your counsellor is still reviewing.', checklistHeading: 'Checklist:', nextStep: 'Your counsellor will contact you.', sourcesHeading: 'Official sources:' },
      simple: { language: 'en-simple', title: 'Update (simple English)', intro: 'Hello. This is about {requestKey}.', reviewedHeading: 'Some information changed:', nothingReviewed: 'We are still looking.', checklistHeading: 'Your checklist:', nextStep: 'We will tell you what to do.', sourcesHeading: 'Where this comes from:' },
    },
    topics: { 'XT100-R1-APPLY-FROM': { english: 'where a student applies from', simple: 'where you apply from' } },
    checklistStatus: { collected: { english: 'received', simple: 'we have it' }, verified_by_counsellor: { english: 'checked', simple: 'checked' }, re_verify: { english: 'to check again', simple: 'check again' } },
  },
});

const livePage = () => fetchCounter(async () => ({ ok: true, status: 200, html: pageFor(`Intro. ${NEW} Footer.`), blocked: false }));
const blocked = () => fetchCounter(async () => ({ ok: false, status: 403, html: 'Access Denied', blocked: true }));
const cases = [
  { requestKey: 'XT-1', facts: { pack: 'XT-100', applyFrom: 'inside', label: 'SAMPLE DATA', checklist: {} } },
  { requestKey: 'XT-2', facts: { pack: 'XT-100', applyFrom: 'outside', label: 'SAMPLE DATA', checklist: {} } },
];

test('the fake second pack passes the unchanged pack validator', () => {
  assert.deepEqual(validatePack(fakePack()), []);
});

test('second pack, live page readable: change confirmed LIVE, XT-1 flagged, XT-2 not, Desk source row is a live confirmation', async () => {
  const pack = fakePack(), kvs = memKvs(), now = clock();
  await runLiveCheck({ pack, fetchPage: livePage(), allowedHost: HOST, kvs, now });
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  assert.equal(changes.length, 1);
  assert.ok(changes[0].lastConfirmedAt && !changes[0].basis);
  const desk = buildDesk({ pack, changes, sourceStates, cases: cases.map((c) => ({ ...c, receipts: null })), now: now(), receiptKey: 'k'.repeat(64) });
  const flagged = desk.cases.filter((c) => c.impacts.some((i) => i.matched === true)).map((c) => c.requestKey);
  assert.deepEqual(flagged, ['XT-1']);
  assert.equal(desk.sources[0].status, 'confirmed');
  assert.equal(desk.sources[0].buildTimeText, null);
});

// KNOWN GAP found by this proof (not hidden): the Rovo/MCP source output lists sources from domain/sources.js, which
// is the AU-500 list (and PACK = 'AU-500'). A second pack needs that list derived from the pack: see ADD_A_COUNTRY.md step 6.
test('KNOWN GAP: the agent source list is still the AU-500 list, so a second pack is not visible there yet', async () => {
  const pack = fakePack(), kvs = memKvs(), now = clock();
  await runLiveCheck({ pack, fetchPage: livePage(), allowedHost: HOST, kvs, now });
  const { sourceStates } = await loadEngineState({ pack, kvs });
  const ids = sourcesFromStates(sourceStates, new Date(now())).sources.map((x) => x.sourceId);
  assert.deepEqual(ids, ['AU500-S1', 'AU500-S2']);
});

test('second pack, page blocked (R1 fallback): flagged from the build-time capture, labelled, never live; the same engine path', async () => {
  const pack = fakePack(), kvs = memKvs(), now = clock();
  await runLiveCheck({ pack, fetchPage: blocked(), allowedHost: HOST, kvs, now });
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  assert.equal(changes[0].basis, 'build-time capture');
  const desk = buildDesk({ pack, changes, sourceStates, cases: cases.map((c) => ({ ...c, receipts: null })), now: now(), receiptKey: 'k'.repeat(64) });
  assert.deepEqual(desk.cases.filter((c) => c.impacts.some((i) => i.matched === true)).map((c) => c.requestKey), ['XT-1']);
  assert.equal(desk.sources[0].buildTimeText, 'Verified from the official page at build time on 2026-12-01; the live check is blocked by the site');
});

test('second pack: student draft is built from the pack templates only (nothing country specific in the code)', () => {
  const pack = fakePack();
  const receipt = { status: 'current', decision: 'confirmed', ruleId: 'XT100-R1-APPLY-FROM', ruleVersion: 'v-new', evidence: [{ label: 'OFFICIAL SOURCE', url: URL_LIVE, lastConfirmedAt: '2026-12-02T00:00:00.000Z' }], receiptId: 'rcpt-0123456789abcdef' };
  const d = buildStudentDraft({ pack, c: { requestKey: 'XT-1', sampleData: true, receipts: [receipt], checklist: [] }, sources: [] });
  assert.match(d.text, /^SAMPLE DATA\.\nThis is an update about your request XT-1\./);
  assert.match(d.text, /- where a student applies from/);
  assert.match(d.text, new RegExp(`${URL_LIVE.replace(/[.]/g, '\\.')} \\(last confirmed 2026-12-02\\)`));
  assert.ok(d.text.endsWith('This is an update from your counsellor, not a visa decision.'));
});
