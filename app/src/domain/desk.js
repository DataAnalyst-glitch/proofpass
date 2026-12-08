// Pure helpers for Today's Desk (Phase 0 spike): bounded JQL and row mapping.

export const DESK_LIMIT = 5;

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;

export const buildRecentRequestsJql = (projectKey) => {
  if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) {
    throw new Error('Invalid project key');
  }
  return `project = "${projectKey}" ORDER BY created DESC`;
};

export const toDeskRows = (searchResponse) => {
  const issues = Array.isArray(searchResponse?.issues) ? searchResponse.issues : [];
  return issues.slice(0, DESK_LIMIT).map((issue) => ({
    key: String(issue?.key ?? ''),
    summary: String(issue?.fields?.summary ?? ''),
    status: String(issue?.fields?.status?.name ?? 'Unknown'),
  }));
};

// Phase 1: all cases in the project (bounded by the caller's maxResults), oldest first.
export const buildCasesJql = (projectKey) => {
  if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) {
    throw new Error('Invalid project key');
  }
  return `project = "${projectKey}" ORDER BY created ASC`;
};
