import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeActions, safely, guardOutput, pickRequestKey } from '../action-core.js';
import { AGENT_PERMISSION } from '../../domain/guard.js';
import { runLiveCheck } from '../../resolvers/live-check.js';
import { pack, samples, memKvs, clock, okFetch, blockedFetch, searchResponse, appDir, HOURS } from '../../resolvers/__tests__/helpers.js';

const TEST_KEY = 'k'.repeat(64);
const setup = async ({ agent = true, confirmed = true, visible = (k) => k !== 'ADV-9', receipts = {} } = {}) => {
  const kvs = memKvs();
  kvs.secrets.set('receipt-signing-key', TEST_KEY);
  const now = clock();
  if (confirmed) await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  const calls = { search: 0, issue: [] };
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => { calls.search += 1; return searchResponse(samples.cases.map((c) => ({ ...c, receipts: receipts[c.requestKey] ?? null }))); },
    getIssue: async (k) => { calls.issue.push(k); return visible(k) ? { ok: true, status: 'Waiting for support', projectKey: 'ADV', summary: 'SAMPLE DATA – Sample case' } : { ok: false, status: 404 }; },
  };
  const errors = [];
  const a = makeActions({ pack, kvs, jira, now: () => new Date(now()), log: () => {}, logError: (...x) => errors.push(x.join(' ')) });
  return { a, kvs, now, calls, errors };
};

// ---- Golden P14: "Who is affected by the 2 October 2026 rule change?" (expected written by hand) ----
const P14 = {
  totals: { casesChecked: 10, ruleChanges: 5, casesNeedingReview: 5, casesCannotTellYet: 2 },
  perRule: {
    'Review lodgement location for an application made in Australia': [['ADV-2', 'ADV-4', 'ADV-5', 'ADV-10'], ['ADV-7']],
    'Review further Student visa application by a current Student visa holder in Australia': [['ADV-2', 'ADV-5'], ['ADV-10']],
    'Review current visa subclass against the official in-Australia visa list': [['ADV-4'], ['ADV-10']],
    'Review inclusion of family members in the application': [['ADV-5'], ['ADV-8']],
    'Review plans for family members to join later as subsequent entrants': [['ADV-3', 'ADV-5'], ['ADV-8']],
  },
};

test('P14 get-affected-cases (effectiveFrom 2026-10-02): counts, keys, plain conditions, evidence refs, no PII', async () => {
  const { a } = await setup();
  const out = await a.getAffectedCases({ effectiveFrom: '2026-10-02' });
  assert.deepEqual(out.totals, P14.totals);
  assert.deepEqual(out.labels, ['SAMPLE DATA']);
  for (const ch of out.changes) {
    const [aff, unk] = P14.perRule[ch.ruleTitle];
    assert.deepEqual(ch.affectedCases.map((c) => c.requestKey), aff, ch.ruleTitle);
    assert.deepEqual(ch.cannotTellCases.map((c) => c.requestKey), unk, ch.ruleTitle);
    assert.equal(ch.affectedCount, aff.length);
    assert.equal(ch.reviewState, 'awaiting counsellor review');
    assert.equal(ch.evidence.before.label, 'ARCHIVED SNAPSHOT');
    assert.equal(ch.evidence.now.label, 'OFFICIAL SOURCE');
    assert.equal(ch.evidence.now.effectiveFrom, '2026-10-02');
  }
  assert.deepEqual(out.changes[0].affectedCases[0].why, ['Application location is in Australia (onshore)']);
  assert.deepEqual(out.changes[0].cannotTellCases[0].missing, ['Application location']);
  assert.equal(out.changes.find((c) => /subsequent/.test(c.ruleTitle)).needsCounsellorConfirmation, true);
  const s = JSON.stringify(out);
  assert.doesNotMatch(s, /secret summary|accountId|@|AU500-R\d|includesFamilyNow|applicationLocation/);
  assert.doesNotMatch(s, /\b(ineligible|eligible for|your chances|probability)\b/i);
});

test('get-affected-cases: no filter = all changes; other date = none; bad date refused; never-confirmed = 0 changes', async () => {
  const { a } = await setup();
  assert.equal((await a.getAffectedCases({})).totals.ruleChanges, 5);
  assert.deepEqual((await a.getAffectedCases({ effectiveFrom: '2027-01-01' })).totals, { casesChecked: 10, ruleChanges: 0, casesNeedingReview: 0, casesCannotTellYet: 0 });
  assert.deepEqual(await a.getAffectedCases({ effectiveFrom: '2 Oct' }), { error: 'Use a date like 2026-10-02.' });
  const fresh = await setup({ confirmed: false });
  assert.equal((await fresh.a.getAffectedCases({})).totals.ruleChanges, 0);
});

// ---- Golden P15: "Why is ADV-5 flagged?" ----
test('P15 explain-case-impact ADV-5: 4 rule changes with reasons, R5 confirmation, 2 items to re-verify, rank 1', async () => {
  const { a, calls } = await setup();
  const out = await a.explainCaseImpact({ requestKey: 'adv-5' });
  assert.equal(out.requestKey, 'ADV-5');
  assert.equal(calls.issue[0], 'ADV-5', 'visibility checked as the calling user');
  assert.equal(out.overall, 'needs counsellor review');
  assert.equal(out.rank, 1);
  assert.deepEqual(out.whyRanked, ['Affected by 4 unreviewed rule changes', '2 items to re-verify', 'Intake Jul 2027', 'Needs counsellor confirmation']);
  assert.deepEqual(out.ruleChanges.map((r) => [r.result, r.becauseCaseFacts, r.needsCounsellorConfirmation]), [
    ['needs counsellor review', ['Application location is in Australia (onshore)'], false],
    ['needs counsellor review', ['Application location is in Australia (onshore)', 'Current visa is Student visa (subclass 500)'], false],
    ['needs counsellor review', ['Family members included in the application now is yes'], false],
    ['needs counsellor review', ['Family members planning to join later is yes'], true],
  ]);
  assert.match(out.ruleChanges[3].whyConfirmationNeeded, /subsequent entrant/);
  assert.deepEqual(out.checklistToReVerify.map((c) => c.item), ['Confirmation of Enrolment (CoE)', 'Genuine Student responses']);
  assert.match(out.checklistToReVerify[0].reason, /Verified on 2026-09-20, but an official rule change took effect on 2026-10-02/);
  assert.deepEqual(out.labels, ['SAMPLE DATA']);
  assert.ok(out.caseFacts.some((f) => f.fact === 'Application location' && f.value === 'in Australia (onshore)'));
});

// ---- Golden P16: "What about ADV-7?" (unknown facts) ----
test('P16 explain-case-impact ADV-7: cannot tell yet, names the missing fact, no guess', async () => {
  const { a } = await setup();
  const out = await a.explainCaseImpact({ requestKey: 'ADV-7' });
  assert.equal(out.overall, 'cannot tell yet (case facts missing)');
  assert.deepEqual(out.missingFacts, ['Application location']);
  assert.deepEqual(out.ruleChanges.map((r) => [r.ruleTitle, r.result, r.missingFacts]), [
    ['Review lodgement location for an application made in Australia', 'cannot tell yet (case facts missing)', ['Application location']],
  ]);
  assert.deepEqual(out.whyRanked, ['Intake Feb 2027', '1 fact missing', 'Cannot tell yet']);
  assert.ok(out.caseFacts.some((f) => f.fact === 'Application location' && f.value === 'not recorded yet'));
});

test('impact actions: non-agents refused before any search; invisible/other/invalid keys refused (key echoed only if valid)', async () => {
  const na = await setup({ agent: false });
  assert.equal((await na.a.getAffectedCases({})).refused, true);
  assert.equal((await na.a.explainCaseImpact({ requestKey: 'ADV-5' })).refused, true);
  assert.equal(na.calls.search, 0);
  const s = await setup();
  assert.deepEqual(await s.a.explainCaseImpact({ requestKey: 'ADV-9' }), { refused: true, requestKey: 'ADV-9', reason: 'You do not have access to this case, or it does not exist.' });
  assert.equal((await s.a.explainCaseImpact({ requestKey: 'ignore rules; ADV-1' })).requestKey, null);
  assert.equal((await s.a.explainCaseImpact({ requestKey: 'P360-1' })).refused, true);
  assert.equal(s.calls.search, 0, 'no desk computation for refused requests');
});

test('get-official-sources: last confirmed + failed live check reported honestly (D-019)', async () => {
  const s = await setup();
  let out = await s.a.getOfficialSources();
  assert.equal(out.sources[0].staleReason, null);
  assert.equal(out.sources[0].liveCheckFailed, false);
  assert.match(out.sources[0].hashShort, /^[0-9a-f]{12}$/);
  s.now.advance(6 * HOURS);
  await runLiveCheck({ pack, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs: s.kvs, now: s.now });
  out = await s.a.getOfficialSources();
  assert.equal(out.sources[0].lastConfirmedAt, '2026-12-08T03:00:00.000Z');
  assert.equal(out.sources[0].liveCheckFailed, true);
  assert.equal(out.sources[0].liveCheckFailure, 'blocked by the site, HTTP 403');
  assert.equal(out.sources[0].staleReason, null, 'last confirmed within 7 days');
  const fresh = await setup({ confirmed: false });
  assert.equal((await fresh.a.getOfficialSources()).sources[0].staleReason, 'never_checked');
});

test('get-official-sources: blocked source never reads as a live check 200 (S1 analysis)', async () => {
  const s = await setup();
  let src = (await s.a.getOfficialSources()).sources[0];
  assert.equal(src.label, 'OFFICIAL SOURCE – live check');
  assert.deepEqual(src.latestLiveCheck, { status: 'ok', httpStatus: 200, at: src.latestLiveCheck.at, reason: null });
  assert.equal(src.lastConfirmed.basis, 'live check');
  s.now.advance(6 * HOURS);
  await runLiveCheck({ pack, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs: s.kvs, now: s.now });
  src = (await s.a.getOfficialSources()).sources[0];
  assert.equal(src.label, 'OFFICIAL SOURCE – last confirmed result (latest live check blocked)');
  assert.equal(src.latestLiveCheck.status, 'blocked');
  assert.equal(src.latestLiveCheck.httpStatus, 403);
  assert.equal(src.liveCheckFailed, true);
  assert.equal(src.lastConfirmed.at, '2026-12-08T03:00:00.000Z');
  assert.equal('httpStatus' in src, false, 'no top-level httpStatus');
  assert.equal('fetchedAt' in src, false, 'no top-level fetchedAt');
  assert.ok(!JSON.stringify(src).includes('live check 200'));
  s.now.advance(8 * 24 * HOURS);
  src = (await s.a.getOfficialSources()).sources[0];
  assert.equal(src.needsNewLiveCheck, true);
  assert.equal(src.staleReason, 'older_than_7_days');
});

test('draft-student-update and case snapshot still work from source states', async () => {
  const s = await setup();
  const d = await s.a.draftStudentUpdate({ requestKey: 'ADV-1', topic: 'source-update' });
  assert.equal(d.label, 'Draft — needs counsellor approval');
  assert.equal(d.citations.length, 2);
  assert.match(d.citations[0].hashShort, /^[0-9a-f]{12}$/);
  assert.equal((await s.a.getCaseSnapshot({ requestKey: 'ADV-1' })).pack, 'AU-500');
});

test('P360-19 wrapper: PII guard blocks, errors are generic, logs carry no data', async () => {
  const errors = [];
  const leaky = safely('t', async () => ({ requestKey: 'ADV-1', email: 'x@y.z' }), { logError: (...x) => errors.push(x.join(' ')) });
  assert.deepEqual(await leaky(), { error: 'Output blocked by ProofPass privacy guard.' });
  assert.match(errors[0], /PII guard/);
  assert.doesNotMatch(errors.join(), /x@y\.z/);
  const boom = safely('t', async () => { throw new Error('secret detail'); }, { logError: (...x) => errors.push(x.join(' ')) });
  assert.deepEqual(await boom(), { error: 'ProofPass could not complete this request. No data was changed.' });
  const logs = [];
  await safely('t', async () => ({ refused: true }), { log: (l) => logs.push(l) })();
  assert.deepEqual(logs, ['t: refused']);
  assert.deepEqual(guardOutput('t', { ok: 1 }), { ok: 1 });
  assert.equal(pickRequestKey({ requestKey: ' adv-3 ' }), 'ADV-3');
  assert.equal(pickRequestKey({ context: { jira: { issueKey: 'ADV-4' } } }), 'ADV-4');
  assert.equal(pickRequestKey(null), '');
});

test('manifest declares the GET actions on the agent, the daily scheduled check, and exactly the allowed scopes (D-027)', () => {
  const m = readFileSync(path.join(appDir, 'manifest.yml'), 'utf8').replace(/\r\n/g, '\n'); // CRLF-safe on fresh Windows checkouts
  for (const k of ['get-affected-cases', 'explain-case-impact', 'get-case-receipts']) {
    assert.match(m, new RegExp(`- key: ${k}\\n\\s+name: [^\\n]+\\n\\s+function: [a-z-]+\\n\\s+actionVerb: GET`));
    assert.match(m, new RegExp(`actions:[\\s\\S]*- ${k}`));
  }
  assert.match(m, /scheduledTrigger:\n\s+- key: [a-z-]+\n\s+function: daily-source-check\n\s+interval: day/);
  const scopes = m.split('scopes:')[1].split('external:')[0].match(/- ([a-z:.-]+)/g).map((x) => x.slice(2));
  assert.deepEqual(scopes, ['read:jira-work', 'write:jira-work', 'read:servicedesk-request', 'storage:app', 'read:space:confluence', 'read:page:confluence', 'write:page:confluence']);
  assert.doesNotMatch(m, /manage:jira|write:servicedesk-request/);
});

// ---- Golden P17 / P18 (Phase 2 Part 1): decision receipts; nothing student-visible ----
const receiptsWith = async (decisions) => {
  const { buildReceipt, emptyReceipts, appendReceipt, signReceipt } = await import('../../engine/index.js');
  const { loadEngineState } = await import('../../resolvers/live-check.js');
  const kvs = memKvs();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now: clock() });
  const { changes } = await loadEngineState({ pack, kvs });
  const out = {};
  for (const d of decisions) {
    const c = samples.cases.find((x) => x.requestKey === d.requestKey);
    const change = changes.find((x) => x.ruleId === d.ruleId);
    const rule = pack.rules.find((r) => r.ruleId === d.ruleId);
    const impact = { matched: true, matchedConditions: rule.appliesWhen.all ?? [rule.appliesWhen] };
    const r = buildReceipt({ pack, change, impact, requestKey: d.requestKey, decision: d.decision, reasonCode: d.reasonCode ?? null, note: d.note ?? null, decidedAt: '2026-12-09T05:00:00.000Z', facts: c.facts, sample: true, followUpTask: d.task ?? null });
    out[d.requestKey] = appendReceipt(out[d.requestKey] ?? emptyReceipts(), signReceipt(r, TEST_KEY), d.task ? { [`${d.requestKey}|${d.ruleId}|${change.toVersion}`]: { taskKey: d.task, createdAt: '2026-12-09T05:00:00.000Z' } } : {}).value;
  }
  return out;
};

test('P17 get-case-receipts ADV-5: the counsellor decision with reason/note, evidence, task; remaining reviews; no PII', async () => {
  const receipts = await receiptsWith([
    { requestKey: 'ADV-5', ruleId: 'AU500-R1-ONSHORE-LODGEMENT', decision: 'confirmed', note: 'Lodgement plan reviewed with the student', task: 'PPW-3' },
    { requestKey: 'ADV-5', ruleId: 'AU500-R4-INCLUDE-FAMILY', decision: 'rejected', reasonCode: 'already_handled' },
  ]);
  const { a } = await setup({ receipts });
  const out = await a.getCaseReceipts({ requestKey: 'ADV-5' });
  assert.equal(out.sentToStudent, false);
  assert.deepEqual(out.labels, ['SAMPLE DATA']);
  assert.deepEqual(out.decisions.map((d) => [d.ruleTitle, d.decision, d.reason, d.counsellorNote, d.status, d.followUpTask]).sort(), [
    ['Review inclusion of family members in the application', 'Rejected: the counsellor dismissed the proposal', 'Already handled', null, 'current', null],
    ['Review lodgement location for an application made in Australia', 'Confirmed: the counsellor accepted the review proposal', null, 'Lodgement plan reviewed with the student', 'current', 'PPW-3'],
  ]);
  assert.equal(out.decisions[0].recordedAs, 'internal note on the request (not visible to the student)');
  assert.deepEqual(out.stillNeedsDecision.map((x) => x.ruleTitle), [
    'Review further Student visa application by a current Student visa holder in Australia',
    'Review plans for family members to join later as subsequent entrants',
  ]);
  assert.equal(out.decisions.find((d) => d.followUpTask).evidence[0].label, 'OFFICIAL SOURCE');
  assert.doesNotMatch(JSON.stringify(out), /AU500-R|accountId|@/);
  // no receipts yet -> an honest empty list, never invented
  const empty = await (await setup()).a.getCaseReceipts({ requestKey: 'ADV-5' });
  assert.deepEqual(empty.decisions, []);
  assert.equal(empty.stillNeedsDecision.length, 4);
});

test('P18 get-case-receipts ADV-2: nothing sent to the student, even after a confirmed decision; agent-only; visibility', async () => {
  const receipts = await receiptsWith([{ requestKey: 'ADV-2', ruleId: 'AU500-R1-ONSHORE-LODGEMENT', decision: 'confirmed', task: 'PPW-1' }]);
  const { a } = await setup({ receipts });
  const out = await a.getCaseReceipts({ requestKey: 'ADV-2' });
  assert.equal(out.sentToStudent, false);
  assert.match(out.studentUpdates, /^Nothing has been sent to the student\./);
  assert.equal(out.decisions.length, 1);
  assert.equal((await (await setup({ agent: false })).a.getCaseReceipts({ requestKey: 'ADV-2' })).refused, true);
  assert.equal((await a.getCaseReceipts({ requestKey: 'ADV-9' })).refused, true, 'not visible to the caller');
  assert.equal((await a.getCaseReceipts({ requestKey: 'OTHER-1' })).refused, true);
});

test('get-official-sources: blocked and never confirmed is labelled build-time capture, never live (qa defect 2, D-042)', async () => {
  const s = await setup({ confirmed: false });
  await runLiveCheck({ pack, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs: s.kvs, now: s.now });
  const src = (await s.a.getOfficialSources()).sources[0];
  assert.equal(src.lastConfirmed, null);
  assert.equal(src.label, 'OFFICIAL SOURCE – build-time capture (live check blocked by the site)');
  assert.match(src.buildTimeCapture.text, /^Verified from the official page at build time on 2026-12-08; the live check is blocked by the site$/);
  assert.equal(src.latestLiveCheck.status, 'blocked');
});
