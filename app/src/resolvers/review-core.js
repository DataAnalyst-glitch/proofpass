import { randomBytes } from 'node:crypto';
// Review flow (Phase 2 Part 1): Confirm / Correct / Reject per impact (rule change x case).
// No Forge imports: Jira, KVS and clock are injected (unit-tested). Callers are agent-gated in desk-core.
// - The engine decides what is flagged; the counsellor decides; the receipt records it. AI is not involved.
// - Nothing is customer-visible: the receipt is an issue property + ONE INTERNAL comment.
// - A Jira work item (follow-up task in the configured task project) is created ONLY on an explicit Confirm, idempotently per
//   (requestKey, ruleId, ruleVersion): request property map -> KVS record -> label search -> create.
// - Forge KVS (D-009): anonymous aggregates, short-lived claims and hashed idempotency records only.
import {
  validateDecisionInput, mapImpact, buildReceipt, appendReceipt, readReceiptsRecord, impactReview, receiptStatus,
  factsHash, ruleFactNames, taskIdempotencyKey, recordAggregate, sha256Hex, signReceipt,
} from '../engine/index.js';
import {
  RECEIPTS_PROPERTY, TASK_PROPERTY, receiptCommentBody, followUpTaskFields,
} from '../domain/receipts.js';
import { readStoredCase, saveCaseFacts, KEY } from './impact-core.js';
import { loadEngineState } from './live-check.js';
import { loadConfig } from '../domain/config.js';

// Anonymous review aggregates, split by data kind so that demo (SAMPLE) metrics can be reset on their own (D-031).
// The pre-split key `agg:review:<pack>` only ever held SAMPLE demo decisions and is treated as SAMPLE.
export const AGGREGATE_KEY = (packId, kind) => `agg:review:${packId}:${kind === 'live' ? 'live' : 'sample'}`;
export const LEGACY_AGGREGATE_KEY = (packId) => `agg:review:${packId}`;
export const loadAggregates = async (kvs, packId) => {
  const parts = (await Promise.all([LEGACY_AGGREGATE_KEY(packId), AGGREGATE_KEY(packId, 'sample'), AGGREGATE_KEY(packId, 'live')].map((k) => kvs.get(k)))).filter(Boolean);
  if (!parts.length) return null;
  const counts = {};
  for (const p of parts) for (const [k, v] of Object.entries(p.counts ?? {})) counts[k] = (counts[k] ?? 0) + v;
  return { schema: 1, counts, durationsMs: parts.flatMap((p) => p.durationsMs ?? []) };
};
export const LOCK_TTL_S = 120;
export const SIGNING_KEY = 'receipt-signing-key';
export const lockKey = (requestKey) => `lock:decide:${sha256Hex(requestKey).slice(0, 16)}`;
const taskKvsKey = (idem) => `ppwtask:${sha256Hex(idem).slice(0, 16)}`;
export const idempotencyLabel = (idem) => `ppkey-${sha256Hex(idem).slice(0, 12)}`;
const keyNum = (k) => Number(String(k).split('-')[1]) || 0;
const age = (now, at) => Date.parse(now()) - Date.parse(at ?? 0);

// Atomic create-if-absent (Forge KVS keyPolicy FAIL_IF_EXISTS). A lock older than its TTL is treated as
// abandoned (expired data can be read for a while after expiry). Only ONE caller may take over a given stale
// lock: the takeover itself is an atomic create of `<key>:takeover:<stale token>` (security re-review N3).
// Returns the holder token (string) or null.
export const acquire = async (kvs, key, now) => {
  const token = randomBytes(12).toString('hex');
  const rec = { token, at: now() };
  if (await kvs.setIfAbsent(key, rec, LOCK_TTL_S)) return token;
  const held = await kvs.get(key);
  if (held && age(now, held.at) < LOCK_TTL_S * 1000) return null;
  if (held && !(await kvs.setIfAbsent(`${key}:takeover:${held.token ?? 'none'}`, { at: now() }, LOCK_TTL_S))) return null;
  if (held) await kvs.delete(key);
  return (await kvs.setIfAbsent(key, rec, LOCK_TTL_S)) ? token : null;
};
// Release only a lock we still hold.
export const release = async (kvs, key, token) => {
  if ((await kvs.get(key))?.token === token) await kvs.delete(key);
};

// Per-installation signing key in the Forge secret store (created once; concurrent creators converge).
export const signingKey = async (kvs, { create = false } = {}) => {
  const existing = await kvs.getSecret(SIGNING_KEY);
  if (existing || !create) return existing ?? null;
  await kvs.setSecretIfAbsent(SIGNING_KEY, randomBytes(32).toString('hex'));
  return kvs.getSecret(SIGNING_KEY);
};

// Find or create the ONE follow-up task for (requestKey, ruleId, ruleVersion). Called inside the request lock.
export const ensureFollowUpTask = async ({ jira, kvs, now, record, rule, change, requestKey, sample, taskProjectKey, origin = 'desk' }) => {
  const idem = taskIdempotencyKey({ requestKey, ruleId: rule.ruleId, ruleVersion: change.toVersion });
  // A stored key is reused only if that follow-up issue exists AND carries this idempotency key (re-review N1).
  const reuse = async (taskKey) => (taskKey && (await jira.issueExists(taskKey, idem, taskProjectKey)) ? taskKey : null);
  const fromRecord = await reuse(record.tasks[idem]?.taskKey);
  if (fromRecord) return { ok: true, idem, taskKey: fromRecord, created: false };
  const kvsKey = taskKvsKey(idem);
  // Pending marker BEFORE creating, written atomically: a second creator backs off instead of duplicating.
  if (!(await kvs.setIfAbsent(kvsKey, { pending: true, at: now() }, 365 * 24 * 3600))) {
    const held = await kvs.get(kvsKey);
    const known = await reuse(held?.taskKey);
    if (known) return { ok: true, idem, taskKey: known, created: false };
    if (held?.pending && age(now, held.at) < LOCK_TTL_S * 1000) return { ok: false, code: 'in_progress', error: 'The follow-up task is being created. Try again in a moment.' };
    await kvs.set(kvsKey, { pending: true, at: now() }); // abandoned or deleted task: take over
  }
  let found;
  try {
    found = await jira.findTasksByLabel(idempotencyLabel(idem), taskProjectKey); // a failed search is never read as "no task"
  } catch {
    await kvs.delete(kvsKey);
    return { ok: false, error: 'Could not check Jira for an existing follow-up task. No decision was recorded; try again.' };
  }
  const existing = found.map((i) => i.key).sort((a, b) => keyNum(a) - keyNum(b))[0];
  if (existing) {
    await kvs.set(kvsKey, { taskKey: existing, at: now() });
    return { ok: true, idem, taskKey: existing, created: false };
  }
  const res = await jira.createIssue({
    fields: followUpTaskFields({ rule, change, requestKey, sample, idempotencyLabel: idempotencyLabel(idem), taskProjectKey, origin }),
    properties: [{ key: TASK_PROPERTY, value: { idempotencyKey: idem, requestKey, ruleId: rule.ruleId, ruleVersion: change.toVersion, sample } }],
  });
  if (!res.ok || !res.key) {
    // A 5xx/unknown failure may still have created the issue: keep the marker pending (backoff) so a quick retry
    // cannot create a second one before the label search catches up.
    if ([400, 401, 403, 404].includes(res.status)) await kvs.delete(kvsKey);
    return { ok: false, error: res.status === 400 || res.status === 404
      ? `The follow-up project ${taskProjectKey} was not found or you cannot create work items in it. Ask a Jira admin to check ProofPass Setup. No decision was recorded.`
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
  const config = await loadConfig(kvs);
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

  // One decision per REQUEST at a time; every read below happens inside the lock (security review H1).
  const lk = lockKey(requestKey);
  const held = await acquire(kvs, lk, now);
  if (!held) return refuse('Another decision on this request is being saved. Try again in a moment.', { code: 'in_progress' });
  try {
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

    const key = await signingKey(kvs, { create: true });
    const rg = await jira.getIssueProperty(requestKey, RECEIPTS_PROPERTY);
    if (!rg.ok && rg.status !== 404) return refuse(`Jira refused the read (HTTP ${rg.status})`);
    const rec = readReceiptsRecord(rg.ok ? rg.value : null, { pack, requestKey, key });
    if (!rec.ok) return refuse('The stored receipts on this request are not valid (edited outside ProofPass or damaged). Nothing was changed.', { code: 'receipts_invalid' });
    const statusOf = (r) => receiptStatus({ receipt: r, change: changes.find((c) => c.ruleId === r.ruleId) ?? null, sourceState: sourceStates[rule.sourceId], currentFactsHash: factsHash(stored, ruleFactNames(rule)) });
    const review = impactReview({ receipts: rec.value.receipts.filter((r) => r.ruleId === rule.ruleId), statusOf });
    if (!review.needsDecision) {
      if (review.current?.decision === decision && review.current?.reasonCode === reasonCode) {
        return { saved: false, alreadyDecided: true, receipt: review.current, taskKey: review.current.followUpTask ?? null };
      }
      return refuse('Already decided. A new decision is possible when the official evidence or the case facts change.', { code: 'already_decided' });
    }

    const sample = stored.label === 'SAMPLE DATA';
    let facts = stored;
    let reEvaluation = null;
    let factsSaved = false;
    if (factWrong) {
      const schemaFacts = Object.fromEntries(Object.keys(pack.caseSchema.facts).map((f) => [f, stored[f]]));
      const next = { ...schemaFacts, ...payload.facts };
      if (Object.keys(pack.caseSchema.facts).every((f) => next[f] === stored[f]) && Object.keys(payload.facts).every((f) => f in pack.caseSchema.facts)) {
        return refuse('The corrected facts did not change anything.');
      }
      const saved = await saveCaseFacts({ pack, projectKey, requestKey, facts: next, getProperty: jira.getProperty, putProperty: jira.putProperty });
      if (!saved.saved) return refuse(saved.error === 'Invalid case facts' ? 'Invalid case facts' : saved.error, { errorCount: saved.errors?.length ?? 0 });
      facts = saved.facts;
      factsSaved = true;
      const after = mapImpact({ changeEvent: change, rule, caseRecord: { requestKey, facts }, pack });
      reEvaluation = { before: String(before.matched), after: String(after.matched) };
    }
    const rollbackFacts = async () => { if (factsSaved) await jira.putProperty(requestKey, got.value); };

    // Size check BEFORE any task is created (security review M4).
    const decidedAt = now();
    const draft = signReceipt(buildReceipt({ pack, change, impact: before, requestKey, decision, reasonCode, note, decidedAt, facts, sample, reEvaluation, followUpTask: decision === 'confirmed' ? `${config.taskProjectKey}-999999999` : null }), key);
    if (!appendReceipt(rec.value, draft).ok) { await rollbackFacts(); return refuse('This request has too many stored receipts to add another. Nothing was changed.'); }

    let task = null;
    if (decision === 'confirmed') {
      task = await ensureFollowUpTask({ jira, kvs, now, record: rec.value, rule, change, requestKey, sample, taskProjectKey: config.taskProjectKey });
      if (!task.ok) return refuse(task.error, task.code ? { code: task.code } : {});
    }
    const receipt = signReceipt(buildReceipt({ pack, change, impact: before, requestKey, decision, reasonCode, note, decidedAt, facts, sample, reEvaluation, followUpTask: task?.taskKey ?? null }), key);
    const fitted = appendReceipt(rec.value, receipt, task ? { [task.idem]: rec.value.tasks[task.idem]?.taskKey === task.taskKey ? rec.value.tasks[task.idem] : { taskKey: task.taskKey, createdAt: decidedAt } } : {});
    // Compare-and-set: the property must still be what we read (inside the lock this only fails if something
    // outside ProofPass wrote it meanwhile).
    const again = await jira.getIssueProperty(requestKey, RECEIPTS_PROPERTY);
    if (!again.ok && again.status !== 404) { await rollbackFacts(); return refuse(`Jira refused the read (HTTP ${again.status})`); }
    if (JSON.stringify(again.ok ? again.value : null) !== JSON.stringify(rg.ok ? rg.value : null)) {
      await rollbackFacts();
      return refuse('The receipts on this request changed while saving. Nothing new was recorded; reload and try again.', { code: 'conflict' });
    }
    const put = await jira.putIssueProperty(requestKey, RECEIPTS_PROPERTY, fitted.value);
    if (!put.ok) { await rollbackFacts(); return refuse(`Jira refused to save the receipt (HTTP ${put.status}). Try again; no second task will be created.`); }
    const comment = await jira.addComment(requestKey, receiptCommentBody(receipt));

    const start = Math.max(Date.parse(change.detectedAt), ...review.history.filter((h) => h.status === 'superseded').map((h) => Date.parse(h.receipt.decidedAt)));
    const aggKey = AGGREGATE_KEY(pack.packId, sample ? 'sample' : 'live');
    await kvs.set(aggKey, recordAggregate(await kvs.get(aggKey), { decision, durationMs: Date.parse(decidedAt) - start }));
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
    await release(kvs, lk, held);
  }
};
