// Decision Receipt presentation: plain-language text, the INTERNAL JSM comment (ADF) and the follow-up
// task fields. Pure. Review wording only: never eligibility or outcome language (D-009).
import { DEFAULT_TASK_PROJECT } from './config.js';
export const RECEIPTS_PROPERTY = 'proofpass.receipts';
export const FOLLOW_UP_PROJECT = DEFAULT_TASK_PROJECT; // default only; code paths take the configured key (config.js)
export const INTERNAL_COMMENT_PROPERTY = { key: 'sd.public.comment', value: { internal: true } };
export const RECEIPT_COMMENT_PROPERTY = 'proofpass.receipt';
export const TASK_PROPERTY = 'proofpass.task';

export const DECISION_TEXT = Object.freeze({
  confirmed: 'Confirmed: the counsellor accepted the review proposal',
  corrected: 'Corrected: the counsellor corrected the proposal',
  rejected: 'Rejected: the counsellor dismissed the proposal',
});
export const REASON_TEXT = Object.freeze({
  fact_wrong: 'A case fact was wrong; the corrected facts were re-checked by the engine',
  rule_not_applicable: 'The rule change does not apply to this case',
  needs_more_info: 'More information is needed before deciding',
  already_handled: 'Already handled',
  other: 'Other (see note)',
});
export const STATE_TEXT = Object.freeze({
  open: 'Needs a decision',
  confirmed: 'Confirmed',
  dismissed: 'Dismissed',
  awaiting_info: 'Waiting for more information',
  reopened: 'Still flagged after correction: needs a decision',
  superseded: 'Decision superseded: needs re-review',
});
const RESULT_TEXT = { true: 'needs counsellor review', false: 'not matched', unknown: 'cannot tell yet' };

const utc = (iso) => (iso ? `${iso.slice(0, 16).replace('T', ' ')} UTC` : 'not recorded');
const short = (h) => (h ? h.slice(0, 12) : 'none');
const taskTitle = (ruleTitle) => ruleTitle.replace(/^Review\s+/i, '');

export const followUpSummary = (ruleTitle, requestKey) => `Review ${taskTitle(ruleTitle)} for ${requestKey}`.slice(0, 250);

// Lines of the internal comment, in order. Also used by tests and the report.
export const receiptLines = (r) => {
  const [live, archived] = r.evidence;
  const lines = [
    `ProofPass Decision Receipt ${r.receiptId}${r.label ? ` · ${r.label}` : ''}`,
    'Internal note for the service team. Not visible to the student.',
    `Decision: ${DECISION_TEXT[r.decision]}.`,
    `Rule change: ${r.ruleTitle} (official version ${r.ruleVersion}${r.effectiveFrom ? `, from ${r.effectiveFrom}` : ''}).`,
    `Matched case facts: ${r.matchedConditions.length ? r.matchedConditions.join('; ') : 'none recorded'}.`,
    `Evidence: ${live.label} ${live.url} (quote hash ${short(live.quoteHash)}, ${live.lastConfirmedAt ? `last confirmed ${utc(live.lastConfirmedAt)}` : 'build-time capture of the official page; the live check was blocked by the site'}); ${archived.label} ${archived.url} (quote hash ${short(archived.quoteHash)}${archived.archivedAt ? `, archived ${archived.archivedAt}` : ''}).`,
  ];
  if (r.reasonCode) lines.push(`Reason: ${REASON_TEXT[r.reasonCode]}.`);
  if (r.reEvaluation) lines.push(`Engine re-check after the correction: ${RESULT_TEXT[r.reEvaluation.before]} -> ${RESULT_TEXT[r.reEvaluation.after]}.`);
  if (r.note) lines.push(`Note: ${r.note}`);
  if (r.followUpTask) lines.push(`Follow-up task: ${r.followUpTask}.`);
  lines.push(`Decided ${utc(r.decidedAt)} · engine ${r.engineVersion} · pack ${r.packVersion}.`);
  lines.push('ProofPass records counsellor decisions. It never decides outcomes.');
  return lines;
};

const adf = (lines) => ({ type: 'doc', version: 1, content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) });

export const receiptCommentBody = (receipt) => ({
  body: adf(receiptLines(receipt)),
  properties: [INTERNAL_COMMENT_PROPERTY, { key: RECEIPT_COMMENT_PROPERTY, value: { receiptId: receipt.receiptId, sample: receipt.label === 'SAMPLE DATA' } }],
});

export const followUpTaskFields = ({ rule, change, requestKey, sample, idempotencyLabel, taskProjectKey = DEFAULT_TASK_PROJECT, origin = 'desk' }) => ({
  project: { key: taskProjectKey },
  issuetype: { name: 'Task' },
  summary: followUpSummary(rule.title, requestKey),
  labels: ['proofpass', ...(sample ? ['SAMPLE_DATA'] : []), idempotencyLabel],
  description: adf([
    ...(sample ? ['SAMPLE DATA. Contains no real personal data.'] : []),
    origin === 'agent'
      ? `Follow-up task requested by a counsellor through the ProofPass agent for ${requestKey}. No decision is recorded by creating this task: see the Decision Receipt on the request for what the counsellor decided.`
      : `Follow-up after a counsellor confirmed the review proposal on ${requestKey}.`,
    `Rule change: ${rule.title} (official version ${change.toVersion}${change.effectiveFrom ? `, from ${change.effectiveFrom}` : ''}).`,
    `${change.evidence.to.label}: ${change.evidence.to.url}`,
    rule.reviewInstruction ? `What to check: ${rule.reviewInstruction}` : 'What to check: see the Decision Receipt on the request.',
    origin === 'agent' ? 'Nothing has been sent to the student.' : 'The Decision Receipt is an internal comment on the request. Nothing has been sent to the student.',
  ]),
});

// Receipt -> safe view for the desk and the Rovo action.
export const receiptView = (r, status) => ({
  receiptId: r.receiptId,
  ruleId: r.ruleId,
  ruleTitle: r.ruleTitle,
  ruleVersion: r.ruleVersion,
  decision: r.decision,
  decisionText: DECISION_TEXT[r.decision],
  reasonCode: r.reasonCode,
  reasonText: r.reasonCode ? REASON_TEXT[r.reasonCode] : null,
  note: r.note,
  reEvaluation: r.reEvaluation ? { before: RESULT_TEXT[r.reEvaluation.before], after: RESULT_TEXT[r.reEvaluation.after] } : null,
  matchedConditions: r.matchedConditions,
  evidence: r.evidence,
  decidedAt: r.decidedAt,
  engineVersion: r.engineVersion,
  followUpTask: r.followUpTask,
  status: status.status,
  supersededReason: status.reason,
  studentVisible: false,
  label: r.label,
});
