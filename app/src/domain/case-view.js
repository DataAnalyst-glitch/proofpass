// Portal case-view decision with injected JSM lookups (testable, no Forge imports).
import { canViewCase, isValidIssueKey } from './access.js';

export const DENIED = Object.freeze({ visible: false });

export const getCaseView = async ({ viewerAccountId, requestKey }, jsm) => {
  if (!isValidIssueKey(requestKey)) return DENIED;
  try {
    const reporterAccountId = await jsm.getReporterAccountId(requestKey);
    const participantAccountIds = await jsm.getParticipantAccountIds(requestKey);
    if (!canViewCase({ viewerAccountId, reporterAccountId, participantAccountIds })) return DENIED;
    return { visible: true, requestKey, message: 'ProofPass: your case view (PHASE 0 SPIKE)' };
  } catch {
    return DENIED;
  }
};
