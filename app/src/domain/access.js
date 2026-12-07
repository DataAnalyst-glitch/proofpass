// Pure access rule for the student portal panel. No I/O: the caller supplies the
// reporter and participants fetched server-side, and the viewer id from the Forge
// invocation context (never from the client payload).

const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-[1-9][0-9]*$/;

export const isValidIssueKey = (key) => typeof key === 'string' && ISSUE_KEY.test(key);

const isAccountId = (value) => typeof value === 'string' && value.trim().length > 0;

export const canViewCase = ({ viewerAccountId, reporterAccountId, participantAccountIds }) => {
  if (!isAccountId(viewerAccountId)) return false;
  if (isAccountId(reporterAccountId) && viewerAccountId === reporterAccountId) return true;
  if (!Array.isArray(participantAccountIds)) return false;
  return participantAccountIds.some((id) => isAccountId(id) && id === viewerAccountId);
};
