// Review flow (Phase 2 Part 1): Confirm / Correct / Reject per impact (rule change x case).
// No Forge imports: Jira, KVS and clock are injected (unit-tested). Callers are agent-gated in desk-core.
// - The engine decides what is flagged; the counsellor decides; the receipt records it. AI is not involved.
// - Nothing is customer-visible: the receipt is an issue property + ONE INTERNAL comment.
// - A Jira work item (PPW follow-up task) is created ONLY on an explicit Confirm, idempotently per
//   (requestKey, ruleId, ruleVersion): request property map -> KVS record -> label search -> create.
// - Forge KVS (D-009): anonymous aggregates, short-lived claims and hashed idempotency records only.
import {
  validateDecisionInput, mapImpact, buildReceipt, appendReceipt, readReceiptsRecord, impactReview, receiptStatus,
  factsHash, ruleFactNames, taskIdempotencyKey, recordAggregate, sha256Hex,
} from '../engine/index.js';
import {
  RECEIPTS_PROPERTY, TASK_PROPERTY, receiptCommentBody, followUpTaskFields,
} from '../domain/receipts.js';
import { readStoredCase, saveCaseFacts, KEY } from './impact-core.js';
import { loadEngineState } from './live-check.js';

export const AGGREGATE_KEY = (packId) => `agg:review:${packId}`;
export const CLAIM_TTL_MS = 60 * 1000;
const claimKey = (requestKey, changeId) => `decide:${sha256Hex(`${requestKey}|${changeId}`).slice(0, 16)}`;
const taskKvsKey = (idem) => `ppwtask:${sha256Hex(idem).slice(0, 16)}`;
export const idempotencyLabel = (idem) => `ppkey-${sha256Hex(idem).slice(0, 12)}`;
const keyNum = (k) => Number(String(k).split('-')[1]) || 0;

// One decision per impact at a time (two clicks, two agents). Last writer of the claim wins; others back off.
const claim = async (kvs, key, now) => {
  const held = await kvs.get(key);
  if (held && !held.released && Date.parse(now()) - Date.parse(held.at) < CLAIM_TTL_MS) return null;
  const claimId = sha256Hex(`${key}|${now()}|${Math.random()}`).slice(0, 16);
  await kvs.set(key, { claimId, at: now() });
  return (await kvs.get(key))?.claimId === claimId ? claimId : null;
};
const release = (kvs, key) => kvs.set(key, { released: true, at: new Date(0).toISOString() });

// Find or create the ONE follow-up task for (requestKey, ruleId, ruleVersion).
export const ensureFollowUpTask = async ({ jira, kvs, now, record, rule, change, requestKey, sample }) => {
  const idem = taskIdempotencyKey({ requestKey, ruleId: rule.ruleId, ruleVersion: change.toVersion });
  const fromRecord = record.tasks[idem]?.taskKey;
  if (fromRecord) return { ok: true, idem, taskKey: fromRecord, created: false };
  const kvsKey = taskKvsKey(idem);
  const known = (await kvs.get(kvsKey))?.taskKey;
  if (known) return { ok: true, idem, taskKey: known, created: false };
  const label = idempotencyLabel(idem);
  const found = (await jira.findTasksByLabel(label)).map((i) => i.key).sort((a, b) => keyNum(a) - keyNum(b))[0];
  if (found) {
    await kvs.set(kvsKey, { taskKey: found, at: now() });
    return { ok: true, idem, taskKey: found, created: false };
  }
  const res = await jira.createIssue({
    fields: followUpTaskFields({ rule, change, requestKey, sample, idempotencyLabel: label }),
    properties: [{ key: TASK_PROPERTY, value: { idempotencyKey: idem, requestKey, ruleId: rule.ruleId, ruleVersion: change.toVersion, sample } }],
  });
  if (!res.ok || !res.key) {
    return { ok: false, error: res.status === 400 || res.status === 404
      ? 'The follow-up project PPW was not found or you cannot create work items in it. Ask a Jira admin (seed-demo.mjs creates it on the demo site). No decision was recorded.'
      : `Jira refused to create the follow-up task (HTTP ${res.status}). No decision was recorded.` };
  }
  await kvs.set(kvsKey, { taskKey: res.key, at: now() });
  const link = await jira.linkIssues(requestKey, res.key);
  return { ok: true, idem, taskKey: res.key, created: true, linked: link.ok };
};

const refuse = (error, extra = {}) => ({ error, ...extra });

// deps: { pack, projectKey, payload, kvs, now, log, jira }
export const decideImpact = async ({ pack, projectKey, payload, kvs, now, log = () => {}, jira }) => {
  const { requestKey, changeId } = payload;
  const m = KEY.exec(String(requestKey ?? ''));
  if (!m) return refuse('Invalid request key');
  if (m[1] !== projectKey) return refuse('Request is not in this project');
  const input = validateDecisionInput({ decision: payload.decision, reasonCode: payload.reasonCode, note: payload.note });
  if (!input.ok) return refuse('Invalid decision', { errors: input.errors });
  const { decision, reasonCode, note } = input.value;
  const factWrong = decision === 'corrected' && reasonCode === 'fact_wrong';
  const hasFacts = payload.facts !== undefined && payload.facts !== null;
  if (factWrong && (!hasFacts || typeof payload.facts !== 'object' || Array.isArray(payload.facts))) return refuse('A "fact was wrong" correction needs the corrected case facts.');
  if (!factWrong && hasFacts) return refuse('Case facts can only be changed with the reason "a case fact was wrong".');

  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  const change = changes.find((c) => c.changeId === changeId);
  if (!change) return refuse('This rule change is no longer confirmed on the official page. Reload the desk.');
  const rule = pack.rules.find((r) => r.ruleId === change.ruleId);

  const got = await jira.getProperty(requestKey);
  if (!got.ok && got.status !== 404) return refuse(`Jira refused the read (HTTP ${got.status})`);
  const stored = got.ok ? readStoredCase(pack, got.value) : null;
  if (!stored) return refuse('Record or correct the case facts first.');
  const before = mapImpact({ changeEvent: change, rule, caseRecord: { requestKey, facts: stored }, pack });
  if (before.matched !== true) return refuse('This case is not flagged by this rule change, so there is nothing to decide. Complete or correct the case facts instead.');

  const rg = await jira.getIssueProperty(requestKey, RECEIPTS_PROPERTY);
  if (!rg.ok && rg.status !== 404) return refuse(`Jira refused the read (HTTP ${rg.status})`);
  const rec = readReceiptsRecord(rg.ok ? rg.value : null);
  if (!rec.ok) return refuse('The stored receipts on this request are not valid. Nothing was changed.');
  const statusOf = (r) => receiptStatus({ receipt: r, change: changes.find((c) => c.ruleId === r.ruleId) ?? null, sourceState: sourceStates[rule.sourceId], currentFactsHash: factsHash(stored, ruleFactNames(rule)) });
  const review = impactReview({ receipts: rec.value.receipts.filter((r) => r.ruleId === rule.ruleId), statusOf });
  if (!review.needsDecision) {
    if (review.current?.decision === decision && review.current?.reasonCode === reasonCode) {
      return { saved: false, alreadyDecided: true, receipt: review.current, taskKey: review.current.followUpTask ?? null };
    }
    return refuse('Already decided. A new decision is possible when the official evidence or the case facts change.', { code: 'already_decided' });
  }

  const ck = claimKey(requestKey, changeId);
  if (!(await claim(kvs, ck, now))) return refuse('Another decision on this rule change is being saved. Try again in a moment.', { code: 'in_progress' });
  try {
    const sample = stored.label === 'SAMPLE DATA';
    let facts = stored;
    let reEvaluation = null;
    if (factWrong) {
      const schemaFacts = Object.fromEntries(Object.keys(pack.caseSchema.facts).map((f) => [f, stored[f]]));
      const next = { ...schemaFacts, ...payload.facts };
      if (Object.keys(pack.caseSchema.facts).every((f) => next[f] === stored[f]) && Object.keys(payload.facts).every((f) => f in pack.caseSchema.facts)) {
        return refuse('The corrected facts did not change anything.');
      }
      const saved = await saveCaseFacts({ pack, projectKey, requestKey, facts: next, getProperty: jira.getProperty, putProperty: jira.putProperty });
      if (!saved.saved) return refuse(saved.error === 'Invalid case facts' ? 'Invalid case facts' : saved.error, { errorCount: saved.errors?.length ?? 0 });
      facts = saved.facts;
      const after = mapImpact({ changeEvent: change, rule, caseRecord: { requestKey, facts }, pack });
      reEvaluation = { before: String(before.matched), after: String(after.matched) };
    }

    const decidedAt = now();
    let task = null;
    if (decision === 'confirmed') {
      task = await ensureFollowUpTask({ jira, kvs, now, record: rec.value, rule, change, requestKey, sample });
      if (!task.ok) return refuse(task.error);
    }
    const receipt = buildReceipt({ pack, change, impact: before, requestKey, decision, reasonCode, note, decidedAt, facts, sample, reEvaluation, followUpTask: task?.taskKey ?? null });
    let next = appendReceipt(rec.value, receipt);
    if (task) next = { ...next, tasks: { ...next.tasks, [task.idem]: next.tasks[task.idem] ?? { taskKey: task.taskKey, createdAt: decidedAt } } };
    const put = await jira.putIssueProperty(requestKey, RECEIPTS_PROPERTY, next);
    if (!put.ok) return refuse(`Jira refused to save the receipt (HTTP ${put.status}). Try again; no second task will be created.`);
    const comment = await jira.addComment(requestKey, receiptCommentBody(receipt));

    const start = Math.max(Date.parse(change.detectedAt), ...review.history.filter((h) => h.status === 'superseded').map((h) => Date.parse(h.receipt.decidedAt)));
    await kvs.set(AGGREGATE_KEY(pack.packId), recordAggregate(await kvs.get(AGGREGATE_KEY(pack.packId)), { decision, durationMs: Date.parse(decidedAt) - start }));
    log(`decideImpact decision=${decision} reason=${reasonCode ?? 'none'} task=${task ? (task.created ? 'created' : 'reused') : 'none'} comment=${comment.ok ? 'ok' : `HTTP ${comment.status}`}`);
    return {
      saved: true,
      receipt,
      taskKey: task?.taskKey ?? null,
      taskCreated: Boolean(task?.created),
      commentAdded: Boolean(comment.ok),
      ...(comment.ok ? {} : { warning: 'The receipt was saved, but the internal comment could not be added.' }),
    };
  } finally {
    await release(kvs, ck);
  }
};
