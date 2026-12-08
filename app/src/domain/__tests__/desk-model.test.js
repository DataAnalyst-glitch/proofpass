import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDesk, compareCases } from '../desk-model.js';
import { runLiveCheck, loadEngineState } from '../../resolvers/live-check.js';
import { pack, samples, memKvs, clock, okFetch, blockedFetch, HOURS } from '../../resolvers/__tests__/helpers.js';

// HAND-WRITTEN before the model ran (see docs/phase1/PHASE1_PART2_REPORT.md §ranking):
// affected-by-unreviewed-change count desc > re_verify count desc > intake soonest > missing facts desc > key.
const EXPECTED_ORDER = ['ADV-5', 'ADV-2', 'ADV-4', 'ADV-10', 'ADV-3', 'ADV-6', 'ADV-7', 'ADV-1', 'ADV-9', 'ADV-8'];
// D-024: 'Cases needing review'. No decisions yet: 0 of 5 rule changes reviewed, no median yet.
const EXPECTED_METRICS = { casesNeedingReview: 6, ruleChangesReviewed: 0, ruleChangesTotal: 5, ruleChangesAwaitingReview: 5, itemsToReVerify: 5, decisionsRecorded: 0, medianReviewMs: null };

const confirmedState = async () => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  return { kvs, now };
};
const deskFrom = async (kvs, now, cases = samples.cases) => {
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  return buildDesk({ pack, changes, sourceStates, cases: cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts })), now: now() });
};

test('impact on the desk == hand-written expected for every SAMPLE case and rule (D-020 facts)', async () => {
  const { kvs, now } = await confirmedState();
  const desk = await deskFrom(kvs, now);
  for (const c of samples.cases) {
    const v = desk.cases.find((x) => x.requestKey === c.requestKey);
    assert.equal(v.matched, c.expected.matched, c.requestKey);
    const shown = Object.fromEntries(v.impacts.map((i) => [i.ruleId, i.matched]));
    for (const [ruleId, exp] of Object.entries(c.expected.rules)) assert.equal(shown[ruleId] ?? false, exp, `${c.requestKey} ${ruleId}`);
  }
});

test('checklist display status == hand-written expected (re_verify after the 2026-10-02 rule change)', async () => {
  const { kvs, now } = await confirmedState();
  const desk = await deskFrom(kvs, now);
  for (const c of samples.cases) {
    const v = desk.cases.find((x) => x.requestKey === c.requestKey);
    const got = Object.fromEntries(v.checklist.filter((i) => i.status !== 'not_started').map((i) => [i.itemId, i.displayStatus]));
    assert.deepEqual(got, c.expected.checklist, c.requestKey);
  }
});

test('ranking order, metrics and why-ranked chips == hand-written expectation', async () => {
  const { kvs, now } = await confirmedState();
  const desk = await deskFrom(kvs, now);
  assert.deepEqual(desk.cases.map((c) => c.requestKey), EXPECTED_ORDER);
  assert.deepEqual(desk.cases.map((c) => c.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(desk.metrics, EXPECTED_METRICS);
  const chips = (k) => desk.cases.find((c) => c.requestKey === k).chips.map((x) => x.text);
  assert.deepEqual(chips('ADV-5'), ['Affected by 4 unreviewed rule changes', '2 items to re-verify', 'Intake Jul 2027', 'Needs counsellor confirmation']);
  assert.deepEqual(chips('ADV-10'), ['Affected by 1 unreviewed rule change', 'Intake Jul 2027', '1 fact missing']);
  assert.deepEqual(chips('ADV-6'), ['1 item to re-verify', 'Intake Jul 2027']);
  assert.deepEqual(chips('ADV-7'), ['Intake Feb 2027', '1 fact missing', 'Cannot tell yet']);
  assert.deepEqual(chips('ADV-8'), ['Intake not recorded', '6 facts missing', 'Cannot tell yet']);
  assert.deepEqual(chips('ADV-1'), ['Intake Feb 2027']);
  assert.deepEqual(chips('ADV-3'), ['Affected by 1 unreviewed rule change', 'Intake Jul 2027', 'Needs counsellor confirmation']);
});

test('ranking is deterministic: input order does not matter', async () => {
  const { kvs, now } = await confirmedState();
  const a = await deskFrom(kvs, now);
  const b = await deskFrom(kvs, now, [...samples.cases].reverse());
  assert.deepEqual(b.cases.map((c) => c.requestKey), a.cases.map((c) => c.requestKey));
  const s = (o) => ({ requestKey: 'ADV-1', score: { affected: 0, reVerify: 0, intakeMonth: null, missingFacts: 0, ...o } });
  assert.ok(compareCases(s({ affected: 1 }), s({ reVerify: 9 })) < 0);
  assert.ok(compareCases(s({ reVerify: 1 }), s({ intakeMonth: '2020-01' })) < 0);
  assert.ok(compareCases(s({ intakeMonth: '2027-01' }), s({ intakeMonth: null, missingFacts: 9 })) < 0);
  assert.ok(compareCases(s({ missingFacts: 2 }), s({ missingFacts: 1 })) < 0);
  assert.ok(compareCases({ ...s({}), requestKey: 'ADV-2' }, { ...s({}), requestKey: 'ADV-10' }) < 0);
});

test('impact rows carry plain-language conditions, both evidence quotes with labels, and R3/R5 confirmation flag', async () => {
  const { kvs, now } = await confirmedState();
  const desk = await deskFrom(kvs, now);
  const adv5 = desk.cases.find((c) => c.requestKey === 'ADV-5');
  const r1 = adv5.impacts.find((i) => i.ruleId === 'AU500-R1-ONSHORE-LODGEMENT');
  assert.deepEqual(r1.matchedConditions, ['Application location is in Australia (onshore)']);
  assert.equal(r1.evidence.archived.label, 'ARCHIVED SNAPSHOT');
  assert.equal(r1.evidence.archived.archivedAt, '2026-09-15T08:35:37Z');
  assert.equal(r1.evidence.live.label, 'OFFICIAL SOURCE');
  assert.match(r1.evidence.live.quote, /^From 2 October 2026, most Student visa applications must be lodged outside Australia/);
  assert.equal(r1.review.state, 'open');
  assert.equal(r1.review.needsDecision, true);
  assert.equal(r1.review.stateText, 'Needs a decision');
  const r5 = adv5.impacts.find((i) => i.ruleId === 'AU500-R5-SUBSEQUENT-ENTRANT');
  assert.equal(r5.needsCounsellorConfirmation, true);
  assert.deepEqual(r5.matchedConditions, ['Family members planning to join later is yes']);
  assert.equal(desk.cases.find((c) => c.requestKey === 'ADV-4').impacts.find((i) => i.ruleId === 'AU500-R3-CURRENT-VISA-LIST').needsCounsellorConfirmation, true);
  const adv7 = desk.cases.find((c) => c.requestKey === 'ADV-7');
  assert.deepEqual(adv7.impacts.map((i) => [i.ruleId, i.matched, i.missingFacts]), [['AU500-R1-ONSHORE-LODGEMENT', 'unknown', ['Application location']]]);
  assert.ok(adv7.sampleData);
});

test('desk text never uses eligibility/outcome words, never includes summaries', async () => {
  const { kvs, now } = await confirmedState();
  const desk = await deskFrom(kvs, now);
  const text = JSON.stringify({ ...desk, cases: desk.cases.map((c) => ({ ...c, impacts: c.impacts.map(({ evidence, ...i }) => i), checklist: c.checklist.map(({ evidence, ...i }) => i) })) });
  assert.doesNotMatch(text, /\b(ineligible|eligible for|will be (granted|refused)|your chances|probability|approved)\b/i);
  assert.doesNotMatch(JSON.stringify(desk), /secret summary/);
});

test('sources panel: last confirmed, cooldown, fallback label after a failed live check (D-019)', async () => {
  const { kvs, now } = await confirmedState();
  let desk = await deskFrom(kvs, now);
  assert.equal(desk.sources[0].status, 'confirmed');
  assert.equal(desk.sources[0].fallbackLabel, 'Last confirmed 2026-12-08 03:00 UTC');
  assert.equal(desk.sources[0].cooldown.inCooldown, true);
  assert.equal(desk.checkNowAllowed, false);
  now.advance(6 * HOURS);
  await runLiveCheck({ pack, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  desk = await deskFrom(kvs, now);
  assert.equal(desk.sources[0].status, 'live_check_failed');
  assert.equal(desk.sources[0].fallbackLabel, 'Last confirmed 2026-12-08 03:00 UTC · live check failed (blocked by the site, HTTP 403)');
  assert.deepEqual(desk.metrics, EXPECTED_METRICS, 'engine keeps using the last confirmed changes');
  now.advance(6 * HOURS);
  assert.equal((await deskFrom(kvs, now)).checkNowAllowed, true);
});

test('never checked / migrated from Part 1 / never confirmed labels; empty project', async () => {
  const empty = buildDesk({ pack, changes: [], sourceStates: {}, cases: [], now: '2026-12-08T00:00:00.000Z' });
  assert.deepEqual(empty.metrics, { casesNeedingReview: 0, ruleChangesReviewed: 0, ruleChangesTotal: 0, ruleChangesAwaitingReview: 0, itemsToReVerify: 0, decisionsRecorded: 0, medianReviewMs: null });
  assert.equal(empty.sources[0].fallbackLabel, 'Not checked yet');
  assert.equal(empty.sources[0].status, 'never_checked');
  const migrated = buildDesk({ pack, changes: [], sourceStates: { 'AU500-S1': { lastConfirmedAt: '2026-12-08T01:56:32.000Z', derivedFromChanges: true } }, cases: [], now: '2026-12-08T03:00:00.000Z' });
  assert.equal(migrated.sources[0].fallbackLabel, 'Last confirmed 2026-12-08 01:56 UTC (by the earlier impact check)');
  const migratedFailed = buildDesk({ pack, changes: [], sourceStates: { 'AU500-S1': { lastConfirmedAt: '2026-12-08T01:56:32.000Z', derivedFromChanges: true, lastAttemptAt: '2026-12-08T02:47:00.000Z', lastAttempt: { ok: false, reason: 'blocked by the site, HTTP 403' } } }, cases: [], now: '2026-12-08T03:00:00.000Z' });
  assert.equal(migratedFailed.sources[0].fallbackLabel, 'Last confirmed 2026-12-08 01:56 UTC (by the earlier impact check) · live check failed (blocked by the site, HTTP 403)');
  const never = buildDesk({ pack, changes: [], sourceStates: { 'AU500-S1': { lastAttemptAt: '2026-12-08T02:00:00.000Z', lastAttempt: { ok: false, reason: 'HTTP 403' } } }, cases: [], now: '2026-12-08T03:00:00.000Z' });
  assert.equal(never.sources[0].fallbackLabel, 'Never confirmed · live check failed (HTTP 403)');
});

test('cases without facts or with invalid facts are listed, not hidden', async () => {
  const { kvs, now } = await confirmedState();
  const desk = await deskFrom(kvs, now, [{ requestKey: 'ADV-11', facts: null }, { requestKey: 'ADV-12', facts: { pack: 'AU-500', junk: true } }]);
  const c11 = desk.cases.find((c) => c.requestKey === 'ADV-11');
  const c12 = desk.cases.find((c) => c.requestKey === 'ADV-12');
  assert.equal(c11.factsStatus, 'missing');
  assert.ok(c11.chips.some((x) => x.text === 'No case facts yet'));
  assert.equal(c12.factsStatus, 'invalid');
  assert.ok(c12.chips.some((x) => x.text === 'Case facts need correcting'));
  assert.equal(c12.impacts[0].message, 'Case facts are invalid; counsellor to correct them');
});
