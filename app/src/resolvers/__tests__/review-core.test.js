import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDeskHandlers } from '../desk-core.js';
import { runLiveCheck, sourceStateKey } from '../live-check.js';
import { NOT_AGENT, AGENT_PERMISSION } from '../../domain/guard.js';
import { RECEIPTS_PROPERTY, INTERNAL_COMMENT_PROPERTY, receiptLines } from '../../domain/receipts.js';
import { AGGREGATE_KEY } from '../review-core.js';
import { pack, samples, memKvs, clock, okFetch, searchResponse, HOURS } from './helpers.js';

const R1 = 'AU500-R1-ONSHORE-LODGEMENT';
const R5 = 'AU500-R5-SUBSEQUENT-ENTRANT';
const ctx = { extension: { project: { key: 'ADV' } } };
const tick = () => new Promise((r) => setTimeout(r, 1));

// Fake Jira: issue properties, a PPW project, comments, links, label search. Counts every write.
const fakeJira = ({ agent = true, ppwExists = true, searchLag = false } = {}) => {
  const props = new Map(samples.cases.map((c) => [`${c.requestKey}|proofpass.case`, structuredClone(c.facts)]));
  const issues = new Map();
  const comments = [];
  const links = [];
  const writes = [];
  let seq = 0;
  const get = (k, p) => (props.has(`${k}|${p}`) ? { ok: true, status: 200, value: structuredClone(props.get(`${k}|${p}`)) } : { ok: false, status: 404, value: null });
  const put = (k, p, v) => { writes.push(`${k}|${p}`); props.set(`${k}|${p}`, structuredClone(v)); return { ok: true, status: 200 }; };
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse(samples.cases.map((c) => ({ requestKey: c.requestKey, facts: props.get(`${c.requestKey}|proofpass.case`), receipts: props.get(`${c.requestKey}|${RECEIPTS_PROPERTY}`) }))),
    getProperty: async (k) => get(k, 'proofpass.case'),
    putProperty: async (k, v) => put(k, 'proofpass.case', v),
    getIssueProperty: async (k, p) => get(k, p),
    putIssueProperty: async (k, p, v) => put(k, p, v),
    issueExists: async (k, idem) => issues.has(k) && issues.get(k).properties[0].value.idempotencyKey === idem,
    findTasksByLabel: async (label) => (searchLag ? [] : [...issues].filter(([, i]) => i.fields.labels.includes(label)).map(([key]) => ({ key }))),
    createIssue: async ({ fields, properties }) => {
      await tick();
      if (!ppwExists) return { ok: false, status: 400 };
      seq += 1;
      const key = `PPW-${seq}`;
      issues.set(key, { fields, properties });
      return { ok: true, status: 201, key };
    },
    linkIssues: async (inward, outward) => { links.push([inward, outward]); return { ok: true, status: 201 }; },
    addComment: async (key, body) => { comments.push({ key, body }); return { ok: true, status: 201, id: String(comments.length) }; },
  };
  return { jira, props, issues, comments, links, writes };
};

const setup = async (opts = {}) => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  now.advance(26 * HOURS); // decided a day after detection
  const f = fakeJira(opts);
  const logs = [];
  const h = makeDeskHandlers({ pack, kvs, now, log: (l) => logs.push(l), fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira: f.jira, confluence: {} });
  const desk = async () => h.getDesk({ context: ctx });
  const changeId = async (ruleId) => (await desk()).changes.find((c) => c.ruleId === ruleId).changeId;
  const decide = async (payload) => h.decideImpact({ context: ctx, payload });
  return { h, kvs, now, f, logs, desk, changeId, decide };
};
const receiptsOf = (f, key) => f.props.get(`${key}|${RECEIPTS_PROPERTY}`)?.receipts ?? [];

test('Confirm (ADV-2 x R1): receipt in proofpass.receipts, ONE internal comment, ONE linked PPW task, anonymous aggregates', async () => {
  const s = await setup();
  const out = await s.decide({ requestKey: 'ADV-2', changeId: await s.changeId(R1), decision: 'confirmed', note: 'Checked the lodgement plan' });
  assert.equal(out.saved, true);
  assert.equal(out.taskKey, 'PPW-1');
  assert.equal(out.taskCreated, true);
  const [r] = receiptsOf(s.f, 'ADV-2');
  assert.equal(r.decision, 'confirmed');
  assert.equal(r.followUpTask, 'PPW-1');
  assert.equal(r.label, 'SAMPLE DATA');
  assert.equal(r.studentVisible, false);
  assert.deepEqual(r.matchedConditions, ['Application location is in Australia (onshore)']);
  assert.equal(r.decidedAt, '2026-12-09T05:00:00.000Z');
  assert.deepEqual(s.f.props.get(`ADV-2|${RECEIPTS_PROPERTY}`).tasks, { [`ADV-2|${R1}|v2026-10-02`]: { taskKey: 'PPW-1', createdAt: '2026-12-09T05:00:00.000Z' } });
  // task
  const task = s.f.issues.get('PPW-1');
  assert.equal(task.fields.summary, 'Review lodgement location for an application made in Australia for ADV-2');
  assert.deepEqual(task.fields.labels.slice(0, 2), ['proofpass', 'SAMPLE_DATA']);
  assert.match(task.fields.labels[2], /^ppkey-[0-9a-f]{12}$/);
  assert.equal(task.fields.project.key, 'PPW');
  assert.deepEqual(task.properties[0].value, { idempotencyKey: `ADV-2|${R1}|v2026-10-02`, requestKey: 'ADV-2', ruleId: R1, ruleVersion: 'v2026-10-02', sample: true });
  assert.deepEqual(s.f.links, [['ADV-2', 'PPW-1']]);
  // internal comment
  assert.equal(s.f.comments.length, 1);
  assert.equal(s.f.comments[0].key, 'ADV-2');
  assert.deepEqual(s.f.comments[0].body.properties[0], INTERNAL_COMMENT_PROPERTY);
  assert.deepEqual(s.f.comments[0].body.properties[1], { key: 'proofpass.receipt', value: { receiptId: r.receiptId, sample: true } });
  const text = receiptLines(r).join('\n');
  assert.match(text, /Not visible to the student/);
  assert.doesNotMatch(text, /eligib|approved|refus|chance|probab/i);
  // case facts untouched; KVS holds anonymous aggregates only
  assert.deepEqual(s.f.props.get('ADV-2|proofpass.case'), samples.cases[1].facts);
  const agg = await s.kvs.get(AGGREGATE_KEY('AU-500', 'sample'));
  assert.deepEqual(agg.counts, { confirmed: 1, corrected: 0, rejected: 0 });
  assert.deepEqual(agg.durationsMs, [26 * HOURS]);
  assert.doesNotMatch(JSON.stringify([...s.kvs.m]), /ADV-\d|accountId|Checked the lodgement/);
  // desk: ADV-2 R1 confirmed, 1 left to review, median 26 h
  const d = await s.desk();
  const adv2 = d.cases.find((c) => c.requestKey === 'ADV-2');
  assert.equal(adv2.impacts.find((i) => i.ruleId === R1).review.state, 'confirmed');
  assert.equal(adv2.impacts.find((i) => i.ruleId === R1).review.followUpTask, 'PPW-1');
  assert.equal(adv2.score.affected, 1);
  assert.equal(adv2.receipts[0].status, 'current');
  assert.equal(d.metrics.medianReviewMs, 26 * HOURS);
  assert.equal(d.metrics.decisionsRecorded, 1);
});

test('IDEMPOTENCY: confirming again (sequential double click) and concurrent double confirm never create a second task/receipt/comment', async () => {
  const s = await setup();
  const changeId = await s.changeId(R1);
  await s.decide({ requestKey: 'ADV-2', changeId, decision: 'confirmed' });
  const again = await s.decide({ requestKey: 'ADV-2', changeId, decision: 'confirmed' });
  assert.equal(again.alreadyDecided, true);
  assert.equal(again.taskKey, 'PPW-1');
  assert.equal(s.f.issues.size, 1);
  assert.equal(receiptsOf(s.f, 'ADV-2').length, 1);
  assert.equal(s.f.comments.length, 1);

  const c = await setup();
  const id = await c.changeId(R1);
  const both = await Promise.all([c.decide({ requestKey: 'ADV-2', changeId: id, decision: 'confirmed' }), c.decide({ requestKey: 'ADV-2', changeId: id, decision: 'confirmed' })]);
  assert.equal(both.filter((o) => o.saved).length, 1);
  assert.equal(both.filter((o) => o.code === 'in_progress').length, 1);
  assert.equal(c.f.issues.size, 1, 'one task');
  assert.equal(c.f.comments.length, 1, 'one comment');
  assert.equal(receiptsOf(c.f, 'ADV-2').length, 1, 'one receipt');
  // after it finished, the next click is "already decided", not "in progress"
  assert.equal((await c.decide({ requestKey: 'ADV-2', changeId: id, decision: 'confirmed' })).alreadyDecided, true);
  // a different decision on an already-decided impact is refused (nothing written)
  const before = c.f.writes.length;
  assert.match((await c.decide({ requestKey: 'ADV-2', changeId: id, decision: 'rejected', reasonCode: 'already_handled' })).error, /Already decided/);
  assert.equal(c.f.writes.length, before);
});

test('IDEMPOTENCY: a task created before a failed receipt write is reused (KVS record, then label search), never duplicated', async () => {
  const s = await setup();
  const changeId = await s.changeId(R1);
  const realPut = s.f.jira.putIssueProperty;
  s.f.jira.putIssueProperty = async () => ({ ok: false, status: 500 });
  const failed = await s.decide({ requestKey: 'ADV-2', changeId, decision: 'confirmed' });
  assert.match(failed.error, /Jira refused/);
  assert.equal(s.f.issues.size, 1);
  s.f.jira.putIssueProperty = realPut;
  const retry = await s.decide({ requestKey: 'ADV-2', changeId, decision: 'confirmed' });
  assert.equal(retry.saved, true);
  assert.equal(retry.taskKey, 'PPW-1');
  assert.equal(retry.taskCreated, false);
  assert.equal(s.f.issues.size, 1);
  // label search fallback when the KVS record is gone
  const t = await setup();
  const id = await t.changeId(R1);
  t.f.jira.putIssueProperty = async () => ({ ok: false, status: 500 });
  await t.decide({ requestKey: 'ADV-2', changeId: id, decision: 'confirmed' });
  for (const k of [...t.kvs.m.keys()].filter((x) => x.startsWith('ppwtask:'))) t.kvs.m.delete(k);
  t.f.jira.putIssueProperty = async (k, p, v) => { t.f.props.set(`${k}|${p}`, structuredClone(v)); return { ok: true, status: 200 }; };
  assert.equal((await t.decide({ requestKey: 'ADV-2', changeId: id, decision: 'confirmed' })).taskKey, 'PPW-1');
  assert.equal(t.f.issues.size, 1);
});

test('Correct (ADV-10 x R1, fact_wrong): facts updated, engine re-evaluates (not matched), no task, receipt + internal comment; label/checklist kept', async () => {
  const s = await setup();
  const out = await s.decide({ requestKey: 'ADV-10', changeId: await s.changeId(R1), decision: 'corrected', reasonCode: 'fact_wrong', facts: { applicationLocation: 'offshore' } });
  assert.equal(out.saved, true);
  assert.equal(out.taskKey, null);
  const facts = s.f.props.get('ADV-10|proofpass.case');
  assert.equal(facts.applicationLocation, 'offshore');
  assert.equal(facts.label, 'SAMPLE DATA');
  const [r] = receiptsOf(s.f, 'ADV-10');
  assert.deepEqual(r.reEvaluation, { before: 'true', after: 'false' });
  assert.equal(r.reasonCode, 'fact_wrong');
  assert.equal(r.followUpTask, null);
  assert.equal(s.f.issues.size, 0, 'no Jira work item before an explicit Confirm');
  assert.equal(s.f.comments.length, 1);
  const adv10 = (await s.desk()).cases.find((c) => c.requestKey === 'ADV-10');
  assert.equal(adv10.impacts.some((i) => i.ruleId === R1), false, 'R1 no longer matches on the corrected facts');
  assert.equal(adv10.receipts[0].reEvaluation.after, 'not matched');
  assert.equal(adv10.receipts[0].status, 'current');
});

test('Correct: fact_wrong needs a fact change; other reasons take no facts; still-matching correction re-opens', async () => {
  const s = await setup();
  const id = await s.changeId(R1);
  assert.match((await s.decide({ requestKey: 'ADV-10', changeId: id, decision: 'corrected', reasonCode: 'fact_wrong' })).error, /facts/);
  assert.match((await s.decide({ requestKey: 'ADV-10', changeId: id, decision: 'corrected', reasonCode: 'fact_wrong', facts: { applicationLocation: 'onshore' } })).error, /did not change/);
  assert.match((await s.decide({ requestKey: 'ADV-10', changeId: id, decision: 'corrected', reasonCode: 'rule_not_applicable', facts: { applicationLocation: 'offshore' } })).error, /facts/);
  assert.match((await s.decide({ requestKey: 'ADV-10', changeId: id, decision: 'corrected', reasonCode: 'fact_wrong', facts: { passportNumber: 'X' } })).error, /Invalid case facts/);
  assert.equal(s.f.writes.length, 0);
  // fact_wrong on a fact the rule does not use: R1 still matches -> 'reopened' (needs a decision)
  const out = await s.decide({ requestKey: 'ADV-10', changeId: id, decision: 'corrected', reasonCode: 'fact_wrong', facts: { intakeMonth: '2027-02' } });
  assert.deepEqual(out.receipt.reEvaluation, { before: 'true', after: 'true' });
  const r1 = (await s.desk()).cases.find((c) => c.requestKey === 'ADV-10').impacts.find((i) => i.ruleId === R1);
  assert.equal(r1.review.state, 'reopened');
  assert.equal(r1.review.needsDecision, true);
  // needs_more_info keeps it open as 'awaiting_info'
  await s.decide({ requestKey: 'ADV-10', changeId: id, decision: 'corrected', reasonCode: 'needs_more_info' });
  const d = await s.desk();
  assert.equal(d.cases.find((c) => c.requestKey === 'ADV-10').impacts.find((i) => i.ruleId === R1).review.state, 'awaiting_info');
  assert.ok(d.cases.find((c) => c.requestKey === 'ADV-10').chips.some((c) => c.text === 'Waiting for more information'));
  assert.equal(s.f.issues.size, 0);
});

test('Reject (ADV-3 x R5): reason required; dismissed; no task; ranking drops ADV-3', async () => {
  const s = await setup();
  const id = await s.changeId(R5);
  assert.match(JSON.stringify(await s.decide({ requestKey: 'ADV-3', changeId: id, decision: 'rejected' })), /reasonCode: one of/);
  const before = (await s.desk()).cases.find((c) => c.requestKey === 'ADV-3').rank;
  const out = await s.decide({ requestKey: 'ADV-3', changeId: id, decision: 'rejected', reasonCode: 'already_handled' });
  assert.equal(out.saved, true);
  assert.equal(s.f.issues.size, 0);
  const adv3 = (await s.desk()).cases.find((c) => c.requestKey === 'ADV-3');
  assert.equal(adv3.impacts[0].review.state, 'dismissed');
  assert.ok(adv3.rank > before);
  assert.ok(adv3.chips.some((c) => c.text === 'All rule changes reviewed'));
});

test('refusals write nothing: not-flagged impact, unknown change, other project, personal data in note, invalid decision', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  const cases = [
    [{ requestKey: 'ADV-3', changeId: r1, decision: 'confirmed' }, /not flagged/],
    [{ requestKey: 'ADV-2', changeId: 'chg-0000000000000000', decision: 'confirmed' }, /no longer confirmed/],
    [{ requestKey: 'OTHER-2', changeId: r1, decision: 'confirmed' }, /not in this project/],
    [{ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed', note: 'email me at x.y@example.com' }, /personal data/],
    [{ requestKey: 'ADV-2', changeId: r1, decision: 'approve' }, /decision/],
    [{ requestKey: 'ADV-7', changeId: r1, decision: 'confirmed' }, /not flagged/], // unknown impact: complete the facts first
  ];
  for (const [payload, re] of cases) assert.match(JSON.stringify(await s.decide(payload)), re, JSON.stringify(payload));
  assert.equal(s.f.writes.length + s.f.issues.size + s.f.comments.length, 0);
});

test('agent gate + rate limit on decideImpact; PPW missing -> clear error and no receipt', async () => {
  const n = await setup({ agent: false });
  assert.deepEqual(await n.h.decideImpact({ context: ctx, payload: { requestKey: 'ADV-2', changeId: 'x', decision: 'confirmed' } }), NOT_AGENT);
  const p = await setup({ ppwExists: false });
  const out = await p.decide({ requestKey: 'ADV-2', changeId: await p.changeId(R1), decision: 'confirmed' });
  assert.match(out.error, /follow-up project PPW/);
  assert.equal(receiptsOf(p.f, 'ADV-2').length, 0);
  assert.equal(p.f.comments.length, 0);
});

test('INVALIDATION end-to-end: evidence changes after the decision -> receipt superseded, ADV-2 back up the desk; re-confirm reuses the task', async () => {
  const s = await setup();
  const id = await s.changeId(R1);
  for (const rule of [R1, 'AU500-R2-FURTHER-STUDENT-VISA-ONSHORE']) await s.decide({ requestKey: 'ADV-2', changeId: await s.changeId(rule), decision: 'confirmed' });
  let d = await s.desk();
  const reviewedRank = d.cases.find((c) => c.requestKey === 'ADV-2').rank;
  assert.equal(d.cases.find((c) => c.requestKey === 'ADV-2').score.affected, 0);
  // the official page fingerprint changes AFTER the decision (as a later live check would record)
  s.now.advance(2 * HOURS);
  const key = sourceStateKey('AU-500', 'AU500-S1');
  await s.kvs.set(key, { ...(await s.kvs.get(key)), fingerprintChangedAt: s.now() });
  d = await s.desk();
  const adv2 = d.cases.find((c) => c.requestKey === 'ADV-2');
  assert.equal(adv2.impacts.find((i) => i.ruleId === R1).review.state, 'superseded');
  assert.equal(adv2.receipts[0].status, 'superseded');
  assert.match(adv2.receipts[0].supersededReason, /^The official page changed after this decision/);
  assert.equal(adv2.chips[0].text, '2 decisions superseded: needs re-review');
  assert.ok(adv2.rank < reviewedRank, `back up the desk: ${reviewedRank} -> ${adv2.rank}`);
  // re-confirm: new receipt, same follow-up task (same rule version), no duplicate
  const again = await s.decide({ requestKey: 'ADV-2', changeId: id, decision: 'confirmed' });
  assert.equal(again.saved, true);
  assert.equal(again.taskKey, 'PPW-1');
  assert.equal(s.f.issues.size, 2, 'PPW-1 (R1) + PPW-2 (R2) only');
  assert.equal(receiptsOf(s.f, 'ADV-2').length, 3);
});

// ---- Security review H1 / M1 / M3 / L2 regressions ----
test('H1: a decision racing another on the same request is refused (lock held), never overwrites the first receipt', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  const realGet = s.f.jira.getIssueProperty;
  let raced = null;
  s.f.jira.getIssueProperty = async (k, p) => {
    if (!raced && p === RECEIPTS_PROPERTY) raced = await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' }); // competitor arrives mid-read
    return realGet(k, p);
  };
  const rejected = await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'rejected', reasonCode: 'already_handled' });
  assert.equal(raced.code, 'in_progress');
  assert.equal(rejected.saved, true);
  s.f.jira.getIssueProperty = realGet;
  const late = await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' });
  assert.equal(late.code, 'already_decided');
  assert.deepEqual(receiptsOf(s.f, 'ADV-2').map((r) => r.decision), ['rejected']);
  assert.equal(s.f.issues.size, 0, 'no task: the Reject won');
  assert.equal(s.f.comments.length, 1);
});

test('H1: a write from outside ProofPass between read and save -> conflict, nothing recorded, corrected facts rolled back', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  const factsBefore = structuredClone(s.f.props.get('ADV-10|proofpass.case'));
  const realGet = s.f.jira.getIssueProperty;
  let n = 0;
  s.f.jira.getIssueProperty = async (k, p) => {
    if (p === RECEIPTS_PROPERTY && (n += 1) === 2) s.f.props.set(`${k}|${p}`, { schema: 1, receipts: [], tasks: {}, junk: 1 });
    return realGet(k, p);
  };
  const out = await s.decide({ requestKey: 'ADV-10', changeId: r1, decision: 'corrected', reasonCode: 'fact_wrong', facts: { applicationLocation: 'offshore' } });
  assert.equal(out.code, 'conflict');
  assert.deepEqual(s.f.props.get('ADV-10|proofpass.case'), factsBefore);
  assert.equal(s.f.comments.length, 0);
});

test('M1: five simultaneous Confirms on one request -> exactly one PPW task, one receipt, one comment', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  const outs = await Promise.all(Array.from({ length: 5 }, () => s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' })));
  assert.equal(outs.filter((o) => o.saved).length, 1);
  assert.ok(outs.filter((o) => !o.saved).every((o) => o.code === 'in_progress'));
  assert.equal(s.f.issues.size, 1);
  assert.equal(receiptsOf(s.f, 'ADV-2').length, 1);
  assert.equal(s.f.comments.length, 1);
});

test('M1: a failed label search refuses (no create); a stale lock (crashed run) is taken over', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  s.f.jira.findTasksByLabel = async () => { throw new Error('label search failed (HTTP 503)'); };
  assert.match((await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' })).error, /Could not check Jira/);
  assert.equal(s.f.issues.size, 0);
  // the failed run released its lock; a lock left by a crashed run expires after LOCK_TTL_S
  s.f.jira.findTasksByLabel = async () => [];
  const lock = [...s.kvs.m.keys()].find((k) => k.startsWith('lock:'));
  assert.equal(lock, undefined, 'lock released in finally');
  const { sha256Hex } = await import('../../engine/index.js');
  await s.kvs.set(`lock:decide:${sha256Hex('ADV-2').slice(0, 16)}`, { token: 'crashed', at: s.now() });
  assert.equal((await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' })).code, 'in_progress');
  s.now.advance(3 * 60 * 1000);
  // the pending task marker from the failed run was removed, so creation proceeds
  assert.equal((await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' })).saved, true);
  assert.equal(s.f.issues.size, 1);
});

test('M3: a deleted follow-up task is not reported as existing; the next Confirm creates a new one', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  assert.equal((await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' })).taskKey, 'PPW-1');
  // reset-review style cleanup: task + receipts deleted in Jira, KVS record left behind
  s.f.issues.delete('PPW-1');
  s.f.props.delete(`ADV-2|${RECEIPTS_PROPERTY}`);
  const again = await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' });
  assert.equal(again.saved, true);
  assert.equal(again.taskKey, 'PPW-2');
  assert.equal(again.taskCreated, true);
});

test('M1 stress (QA 2a): 50 trials of 3 concurrent Confirms with 0-5 ms KVS + Jira latency and a lagging label search -> always 1 task, 1 receipt, 1 comment', async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = () => sleep(Math.random() * 5);
  let bad = 0;
  for (let i = 0; i < 50; i += 1) {
    const s = await setup({ searchLag: i % 2 === 1 });
    const k = s.kvs;
    // every KVS op takes a random delay; setIfAbsent stays atomic at the moment it lands (Forge FAIL_IF_EXISTS)
    for (const op of ['get', 'set', 'delete', 'setIfAbsent']) { const real = k[op]; k[op] = async (...a) => { await jitter(); return real(...a); }; }
    for (const op of ['getIssueProperty', 'putIssueProperty', 'getProperty', 'issueExists', 'findTasksByLabel', 'addComment']) { const real = s.f.jira[op]; s.f.jira[op] = async (...a) => { await jitter(); return real(...a); }; }
    const r1 = await s.changeId(R1);
    await Promise.all([0, 1, 2].map(() => s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' })));
    if (s.f.issues.size !== 1 || receiptsOf(s.f, 'ADV-2').length !== 1 || s.f.comments.length !== 1) bad += 1;
  }
  assert.equal(bad, 0);
});

test('re-review N1: a tasks map pointed at another PPW issue is not reused; N3: one stale-lock takeover, release only own lock', async () => {
  const s = await setup();
  const r1 = await s.changeId(R1);
  await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' });
  s.f.issues.set('PPW-500', { fields: { labels: [] }, properties: [{ key: 'proofpass.task', value: { idempotencyKey: 'other' } }] });
  const rec = s.f.props.get(`ADV-2|${RECEIPTS_PROPERTY}`);
  const idem = Object.keys(rec.tasks)[0];
  s.f.props.set(`ADV-2|${RECEIPTS_PROPERTY}`, { schema: 1, receipts: [], tasks: { [idem]: { taskKey: 'PPW-500', createdAt: rec.tasks[idem].createdAt } } });
  const again = await s.decide({ requestKey: 'ADV-2', changeId: r1, decision: 'confirmed' });
  assert.equal(again.saved, true);
  assert.equal(again.taskKey, 'PPW-1', 'the real follow-up (found via KVS marker + property check), never PPW-500');
  // N3
  const { acquire, release } = await import('../review-core.js');
  const kvs = memKvs();
  const now = clock();
  await kvs.set('L', { token: 'dead', at: now() });
  now.advance(10 * 60 * 1000);
  const [a, b] = await Promise.all([acquire(kvs, 'L', now), acquire(kvs, 'L', now)]);
  assert.equal([a, b].filter(Boolean).length, 1, 'exactly one holder after a stale takeover');
  await release(kvs, 'L', 'not-mine');
  assert.ok(await kvs.get('L'), 'a non-holder cannot release');
  await release(kvs, 'L', a || b);
  assert.equal(await kvs.get('L'), undefined);
});
