// Student portal case view (Phase 2 Part 2). Access is decided first, server-side, with injected JSM lookups
// (testable, no Forge imports). The student sees ONLY updates a counsellor explicitly published with
// "Approve & publish", and only if their signature verifies (anything edited outside ProofPass is not shown).
import { canViewCase, isValidIssueKey } from './access.js';
import { readUpdatesRecord, LANGUAGES, AI_TRANSLATION_LABEL, STUDENT_DISCLAIMER } from '../engine/index.js';

export const DENIED = Object.freeze({ visible: false });
export const NO_UPDATES_TEXT = 'No updates from your counsellor yet. Your counsellor will post updates about your request here, and only after they have checked and approved them.';

const toView = (u) => ({
  updateId: u.updateId,
  publishedAt: u.publishedAt,
  language: u.language,
  languageName: LANGUAGES[u.language],
  title: u.title,
  text: u.text,
  citations: u.citations,
  label: u.label,
  aiLabel: u.aiAssisted ? AI_TRANSLATION_LABEL : null,
});

// opts: { key (receipt signing key or null), allowedHosts }
export const getCaseView = async ({ viewerAccountId, requestKey }, jsm, opts = {}) => {
  if (!isValidIssueKey(requestKey)) return DENIED;
  try {
    const reporterAccountId = await jsm.getReporterAccountId(requestKey);
    const participantAccountIds = await jsm.getParticipantAccountIds(requestKey);
    if (!canViewCase({ viewerAccountId, reporterAccountId, participantAccountIds })) return DENIED;
    const raw = jsm.getStudentUpdates ? await jsm.getStudentUpdates(requestKey) : null;
    const rec = readUpdatesRecord(raw, { requestKey, key: opts.key ?? null, allowedHosts: opts.allowedHosts ?? [] });
    const updates = [...rec.value.updates].reverse().map(toView);
    return { visible: true, requestKey, updates, emptyText: updates.length ? null : NO_UPDATES_TEXT, disclaimer: STUDENT_DISCLAIMER };
  } catch {
    return DENIED;
  }
};
