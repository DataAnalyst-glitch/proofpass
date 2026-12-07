// Today's Desk resolver (PHASE 0 SPIKE): 5 most recent requests in the current
// service project, read as the viewing agent (asUser) so Jira permissions apply.
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { buildRecentRequestsJql, toDeskRows, DESK_LIMIT } from '../domain/desk.js';

const resolver = new Resolver();

resolver.define('getRecentRequests', async ({ context }) => {
  try {
    const projectKey = context?.extension?.project?.key;
    const jql = buildRecentRequestsJql(projectKey);
    const response = await api
      .asUser()
      .requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=${DESK_LIMIT}&fields=summary,status`, {
        headers: { Accept: 'application/json' },
      });
    if (!response.ok) {
      console.error('getRecentRequests: Jira search failed', response.status);
      return { error: `Jira search failed (HTTP ${response.status})` };
    }
    return { projectKey, rows: toDeskRows(await response.json()) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('getRecentRequests failed:', message);
    return { error: message };
  }
});

export const handler = resolver.getDefinitions();
