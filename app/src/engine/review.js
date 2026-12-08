// Review decisions and Decision Receipts (Phase 2 Part 1). Pure, generic, deterministic.
// Code decides what a decision means for an impact; humans make the decision; AI may only explain it.
// D-009: a receipt holds pack data, plain-language conditions, hashes, codes and an optional short note
// (screened for personal data). No account ids, names, emails or document contents.
import { createHmac } from 'node:crypto';
import { sha256Hex } from './text.js';
import { describeCondition } from './explain.js';
import { factsUsed } from './conditions.js';

export const ENGINE_VERSION = '1.3.0';
export const RECEIPTS_SCHEMA = 1;
export const DECISIONS = Object.freeze(['confirmed', 'corrected', 'rejected']);
export const CORRECT_REASONS = Object.freeze(['fact_wrong', 'rule_not_applicable', 'needs_more_info']);
export const REJECT_REASONS = Object.freeze(['rule_not_applicable', 'already_handled', 'other']);
export const REVIEW_STATES = Object.freeze(['open', 'confirmed', 'dismissed', 'awaiting_info', 'reopened', 'superseded']);
export const NEEDS_DECISION = Object.freeze(['open', 'awaiting_info', 'reopened', 'superseded']);
export const NOTE_MAX = 280;
export const MAX_RECEIPTS = 20;
export const MAX_RECORD_BYTES = 28 * 1024; // Jira entity properties are limited to 32 KB
export const MAX_DURATIONS = 500;

const RECEIPT_ID = /^rcpt-[0-9a-f]{16}$/;
const ISO = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s));
// Personal data is not collected in notes: emails, phone numbers, long digit runs, passport-like ids.
export const PERSONAL = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, // email
  /\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}/, // international phone
  /\d{8,}/, // long digit run
  /\b\d{3,4}[\s-]\d{3,4}[\s-]\d{3,4}\b/, // spaced digit groups (phone, card, document numbers)
  /\b[A-Z]{1,2}\d{6,9}\b/i, // passport-like id
  /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/, // dates such as a date of birth
];
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export const validateDecisionInput = ({ decision, reasonCode = null, note = null } = {}) => {
  const errors = [];
  if (!DECISIONS.includes(decision)) errors.push(`decision: one of ${DECISIONS.join('|')}`);
  const code = reasonCode === undefined || reasonCode === '' ? null : reasonCode;
  if (decision === 'confirmed' && code !== null) errors.push('reasonCode: not used when confirming');
  if (decision === 'corrected' && !CORRECT_REASONS.includes(code)) errors.push(`reasonCode: one of ${CORRECT_REASONS.join('|')}`);
  if (decision === 'rejected' && !REJECT_REASONS.includes(code)) errors.push(`reasonCode: one of ${REJECT_REASONS.join('|')}`);
  let text = null;
  if (note !== null && note !== undefined) {
    if (typeof note !== 'string') errors.push('note: must be text');
    else {
      text = note.trim() || null;
      if (text && text.length > NOTE_MAX) errors.push(`note: at most ${NOTE_MAX} characters`);
      if (text && CONTROL.test(text)) errors.push('note: control characters are not allowed');
      if (text && PERSONAL.some((re) => re.test(text))) errors.push('note: personal data (emails, phone or document numbers) is not collected');
    }
  }
  if (decision === 'rejected' && code === 'other' && !text) errors.push('note: required when the reason is "other"');
  return errors.length ? { ok: false, errors, value: null } : { ok: true, errors: [], value: { decision, reasonCode: code, note: text } };
};

const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);

// Hash of ONLY the facts a rule uses (so correcting another rule's facts does not supersede this decision).
export const factsHash = (facts, factNames) =>
  `fh-${sha256Hex(JSON.stringify(canon(Object.fromEntries([...new Set(factNames)].sort().map((f) => [f, facts?.[f] ?? null]))))).slice(0, 16)}`;

export const ruleFactNames = (rule) => [...new Set(factsUsed(rule.appliesWhen))];

export const taskIdempotencyKey = ({ requestKey, ruleId, ruleVersion }) => `${requestKey}|${ruleId}|${ruleVersion}`;

// change: a stored ChangeEvent; impact: engine mapImpact result for (change x case) BEFORE the decision.
// reEvaluation: { before, after } engine results as strings, only when facts were corrected.
export const buildReceipt = ({ pack, change, impact, requestKey, decision, reasonCode = null, note = null, decidedAt, facts, sample = false, reEvaluation = null, followUpTask = null }) => {
  const rule = pack.rules.find((r) => r.ruleId === change.ruleId);
  if (!rule) throw new Error('unknown rule');
  if (!DECISIONS.includes(decision) || !ISO(decidedAt)) throw new Error('invalid decision');
  const to = change.evidence.to;
  const from = change.evidence.from;
  return {
    schema: RECEIPTS_SCHEMA,
    receiptId: `rcpt-${sha256Hex(`${requestKey}|${change.changeId}|${decision}|${decidedAt}`).slice(0, 16)}`,
    requestKey,
    packId: pack.packId,
    packVersion: pack.packVersion,
    changeId: change.changeId,
    ruleId: rule.ruleId,
    ruleTitle: rule.title,
    ruleVersion: change.toVersion,
    fromVersion: change.fromVersion,
    effectiveFrom: change.effectiveFrom ?? null,
    evidence: [
      { label: to.label, url: to.url, versionId: to.versionId, quoteHash: to.quoteHash, lastConfirmedAt: change.lastConfirmedAt ?? null },
      { label: from.label, url: from.url, versionId: from.versionId, quoteHash: from.quoteHash, archivedAt: from.archivedAt ?? null },
    ],
    matchedConditions: (impact?.matchedConditions ?? []).map((c) => describeCondition(pack.caseSchema, c)),
    decision,
    reasonCode,
    note,
    reEvaluation,
    factsHash: factsHash(facts, ruleFactNames(rule)),
    decidedAt,
    engineVersion: ENGINE_VERSION,
    followUpTask,
    label: sample ? 'SAMPLE DATA' : null,
    studentVisible: false,
  };
};

// Approval invalidation (derived, never stored): a decision stands only while the evidence and the facts
// it was made on are unchanged. change: the CURRENT active ChangeEvent for the receipt's rule (or null).
export const receiptStatus = ({ receipt, change, sourceState, currentFactsHash }) => {
  const sup = (reason) => ({ status: 'superseded', reason });
  if (!change) return sup('This rule change is no longer confirmed on the official page.');
  if (change.changeId !== receipt.changeId) return sup('A newer official version of this rule replaced the one decided on.');
  const decided = Date.parse(receipt.decidedAt);
  if (ISO(sourceState?.fingerprintChangedAt) && Date.parse(sourceState.fingerprintChangedAt) > decided) {
    return sup(`The official page changed after this decision (seen ${sourceState.fingerprintChangedAt.slice(0, 10)}).`);
  }
  if (change.lastEvidenceState === 'quote_missing' && ISO(change.lastCheckedAt) && Date.parse(change.lastCheckedAt) > decided) {
    return sup('The official wording was not found at a check after this decision.');
  }
  if (currentFactsHash && receipt.factsHash !== currentFactsHash) return sup('The case facts this rule uses changed after this decision.');
  return { status: 'current', reason: null };
};

const stateOf = (r) => {
  if (r.decision === 'confirmed') return 'confirmed';
  if (r.decision === 'rejected') return 'dismissed';
  if (r.reasonCode === 'rule_not_applicable') return 'dismissed';
  if (r.reasonCode === 'needs_more_info') return 'awaiting_info';
  return r.reEvaluation?.after === 'true' ? 'reopened' : 'dismissed';
};

// receipts: this case's receipts for ONE rule (any version). statusOf(receipt) -> receiptStatus(...).
export const impactReview = ({ receipts, statusOf }) => {
  const sorted = [...receipts].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt));
  const history = sorted.map((r) => ({ receipt: r, ...statusOf(r) }));
  const latest = history.at(-1) ?? null;
  let state = 'open';
  if (latest) state = latest.status === 'superseded' ? 'superseded' : stateOf(latest.receipt);
  return {
    state,
    needsDecision: NEEDS_DECISION.includes(state),
    current: latest && latest.status === 'current' ? latest.receipt : null,
    supersededReason: state === 'superseded' ? latest.reason : null,
    history,
  };
};


// ---- integrity: receipts are signed with a per-installation secret (HMAC-SHA256) ----
// Anyone with "Edit issues" can write issue properties; a signature makes a forged or edited receipt
// detectable, so it can never mark an impact as reviewed or reach the desk/agent.
const canonJson = (v) => JSON.stringify(canon(v));
// Generic HMAC over a canonical JSON object without its `sig` field (receipts, student updates).
export const objectSignature = (obj, key) => {
  const { sig, ...body } = obj;
  return createHmac('sha256', key).update(canonJson(body)).digest('hex').slice(0, 32);
};
export const receiptSignature = (receipt, key) => {
  const { sig, ...body } = receipt;
  return createHmac('sha256', key).update(canonJson(body)).digest('hex').slice(0, 32);
};
export const signReceipt = (receipt, key) => {
  if (typeof key !== 'string' || key.length < 32) throw new Error('signing key missing');
  return { ...receipt, sig: receiptSignature(receipt, key) };
};

const HEX64 = /^[0-9a-f]{64}$/;
const CHANGE_ID = /^chg-[0-9a-f]{16}$/;
const FACTS_HASH = /^fh-[0-9a-f]{16}$/;
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{1,9}-[1-9][0-9]{0,8}$/;
const RESULTS = ['true', 'false', 'unknown'];
const RECEIPT_KEYS = ['schema', 'receiptId', 'requestKey', 'packId', 'packVersion', 'changeId', 'ruleId', 'ruleTitle', 'ruleVersion', 'fromVersion', 'effectiveFrom',
  'evidence', 'matchedConditions', 'decision', 'reasonCode', 'note', 'reEvaluation', 'factsHash', 'decidedAt', 'engineVersion', 'followUpTask', 'label', 'studentVisible', 'sig'];
const isStr = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

// Every field is checked against the pack (titles, versions, evidence URLs and labels come from the pack),
// the decision rules, the note screening and the signature. Returns a list of problems (empty = valid).
export const receiptProblems = (r, { pack, requestKey, key }) => {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['receipt: must be an object'];
  const p = [];
  const extra = Object.keys(r).filter((k) => !RECEIPT_KEYS.includes(k));
  if (extra.length) p.push('receipt: unexpected fields');
  if (r.schema !== RECEIPTS_SCHEMA || !RECEIPT_ID.test(r.receiptId ?? '')) p.push('receipt: schema/id');
  if (r.requestKey !== requestKey) p.push('receipt: request key');
  if (r.packId !== pack.packId || !isStr(r.packVersion, 32) || !isStr(r.engineVersion, 32)) p.push('receipt: pack/engine');
  const rule = pack.rules.find((x) => x.ruleId === r.ruleId);
  if (!rule) return [...p, 'receipt: unknown rule'];
  if (r.ruleTitle !== rule.title) p.push('receipt: rule title');
  const version = rule.versions.find((v) => v.versionId === r.ruleVersion);
  const from = rule.versions.find((v) => v.versionId === r.fromVersion);
  if (!version || !from) p.push('receipt: rule versions');
  if (!CHANGE_ID.test(r.changeId ?? '')) p.push('receipt: change id');
  if (r.effectiveFrom !== null && !/^\d{4}-\d{2}-\d{2}$/.test(r.effectiveFrom ?? '')) p.push('receipt: effectiveFrom');
  const input = validateDecisionInput({ decision: r.decision, reasonCode: r.reasonCode, note: r.note });
  if (!input.ok || input.value.note !== r.note || input.value.reasonCode !== r.reasonCode) p.push('receipt: decision/reason/note');
  if (!Array.isArray(r.evidence) || r.evidence.length !== 2) p.push('receipt: evidence');
  else if (version && from) {
    const [live, archived] = r.evidence;
    const ok = (e, v, timeKey) => e && e.label === v.evidence.label && e.url === v.evidence.url && e.versionId === v.versionId && HEX64.test(e.quoteHash ?? '')
      && Object.keys(e).every((k) => ['label', 'url', 'versionId', 'quoteHash', timeKey].includes(k)) && (e[timeKey] === null || ISO(e[timeKey]));
    if (!ok(live, version, 'lastConfirmedAt') || !ok(archived, from, 'archivedAt')) p.push('receipt: evidence must be the pack evidence');
  }
  if (!Array.isArray(r.matchedConditions) || r.matchedConditions.length > 10 || !r.matchedConditions.every((c) => isStr(c, 200))) p.push('receipt: matched conditions');
  if (r.reEvaluation !== null && !(r.reEvaluation && RESULTS.includes(r.reEvaluation.before) && RESULTS.includes(r.reEvaluation.after) && Object.keys(r.reEvaluation).length === 2)) p.push('receipt: reEvaluation');
  if (!FACTS_HASH.test(r.factsHash ?? '') || !ISO(r.decidedAt)) p.push('receipt: factsHash/decidedAt');
  if (r.followUpTask !== null && !ISSUE_KEY.test(r.followUpTask ?? '')) p.push('receipt: followUpTask');
  if (r.followUpTask !== null && r.decision !== 'confirmed') p.push('receipt: task without confirm');
  if (r.label !== null && r.label !== 'SAMPLE DATA') p.push('receipt: label');
  if (r.studentVisible !== false) p.push('receipt: studentVisible');
  if (!key || typeof r.sig !== 'string' || r.sig !== receiptSignature(r, key)) p.push('receipt: signature');
  return p;
};

export const emptyReceipts = () => ({ schema: RECEIPTS_SCHEMA, receipts: [], tasks: {} });

// Stored property value -> { ok, value, problems }. Absent -> empty. Anything malformed, unsigned or edited is
// refused as a whole (never shown, never trusted, never overwritten). opts: { pack, requestKey, key }.
export const readReceiptsRecord = (raw, opts) => {
  if (raw === null || raw === undefined) return { ok: true, value: emptyReceipts(), problems: [] };
  const bad = (problems) => ({ ok: false, value: null, problems });
  if (typeof raw !== 'object' || Array.isArray(raw) || raw.schema !== RECEIPTS_SCHEMA) return bad(['record: schema']);
  if (Object.keys(raw).some((k) => !['schema', 'receipts', 'tasks'].includes(k))) return bad(['record: unexpected fields']);
  if (!Array.isArray(raw.receipts) || raw.receipts.length > MAX_RECEIPTS || !raw.tasks || typeof raw.tasks !== 'object' || Array.isArray(raw.tasks)) return bad(['record: shape']);
  const problems = raw.receipts.flatMap((r) => receiptProblems(r, opts));
  for (const [idem, t] of Object.entries(raw.tasks)) {
    const [k, ruleId, version] = idem.split('|');
    const rule = opts.pack.rules.find((x) => x.ruleId === ruleId);
    if (k !== opts.requestKey || !rule || !rule.versions.some((v) => v.versionId === version)) problems.push('tasks: key');
    if (!t || !ISSUE_KEY.test(t.taskKey ?? '') || !ISO(t.createdAt) || Object.keys(t).length !== 2) problems.push('tasks: entry');
  }
  if (Buffer.byteLength(JSON.stringify(raw)) > 32 * 1024) problems.push('record: too large');
  return problems.length ? bad([...new Set(problems)]) : { ok: true, value: { schema: RECEIPTS_SCHEMA, receipts: raw.receipts, tasks: raw.tasks }, problems: [] };
};

// Keep the record under the entity-property limit: the latest receipt of every rule always stays; older
// receipts are dropped oldest-first; task entries are kept only for versions a kept receipt refers to.
export const fitReceipts = (record, maxBytes = MAX_RECORD_BYTES) => {
  const latestPerRule = new Map();
  for (const r of record.receipts) if (!latestPerRule.has(r.ruleId) || latestPerRule.get(r.ruleId).decidedAt <= r.decidedAt) latestPerRule.set(r.ruleId, r);
  const keep = new Set([...latestPerRule.values()].map((r) => r.receiptId));
  let receipts = [...record.receipts].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt));
  const size = (rs) => {
    const versions = new Set(rs.map((r) => `${r.requestKey}|${r.ruleId}|${r.ruleVersion}`));
    const tasks = Object.fromEntries(Object.entries(record.tasks).filter(([k]) => versions.has(k)));
    return { rs, tasks, bytes: Buffer.byteLength(JSON.stringify({ schema: RECEIPTS_SCHEMA, receipts: rs, tasks })) };
  };
  let cur = size(receipts);
  while ((cur.bytes > maxBytes || receipts.length > MAX_RECEIPTS) && receipts.some((r) => !keep.has(r.receiptId))) {
    const i = receipts.findIndex((r) => !keep.has(r.receiptId));
    receipts = receipts.filter((_, j) => j !== i);
    cur = size(receipts);
  }
  if (cur.bytes > maxBytes || receipts.length > MAX_RECEIPTS) return { ok: false, value: null };
  return { ok: true, value: { schema: RECEIPTS_SCHEMA, receipts: cur.rs, tasks: cur.tasks } };
};

// Append then fit (see fitReceipts). Returns { ok, value }: not ok when even the minimal record would not fit.
export const appendReceipt = (record, receipt, tasks = {}) => fitReceipts({ ...record, receipts: [...record.receipts, receipt], tasks: { ...record.tasks, ...tasks } });

// Anonymous aggregates for Forge storage: counts per decision and review durations. Nothing else.
export const recordAggregate = (agg, { decision, durationMs }) => {
  if (!DECISIONS.includes(decision)) throw new Error('invalid decision');
  const base = agg?.schema === 1 ? agg : { schema: 1, counts: { confirmed: 0, corrected: 0, rejected: 0 }, durationsMs: [] };
  return {
    schema: 1,
    counts: { ...base.counts, [decision]: (base.counts[decision] ?? 0) + 1 },
    durationsMs: [...base.durationsMs, Math.max(0, Math.round(Number(durationMs) || 0))].slice(-MAX_DURATIONS),
  };
};

export const medianMs = (values) => {
  if (!Array.isArray(values) || values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};
