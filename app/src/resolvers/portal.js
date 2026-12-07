// Student portal request panel resolver (PHASE 0 SPIKE).
// Authorization is decided here, server-side, before any case data is returned:
// - viewer = context.accountId from the Forge invocation context (not the payload)
// - request key = context.extension.request.key (not the payload)
// - reporter and participants are read asApp, so the result does not depend on
//   what the viewer can see; the viewer must be the reporter or a participant.
// Organisation-shared visibility is intentionally NOT accepted.
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { canViewCase, isValidIssueKey } from '../domain/access.js';

const DENIED = { visible: false };
const MAX_PARTICIPANT_PAGES = 10;

const fetchJson = async (path) => {
  const response = await api.asApp().requestJira(path, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`JSM API HTTP ${response.status}`);
  return response.json();
};

const fetchParticipantIds = async (requestKey) => {
  const ids = [];
  let start = 0;
  for (let page = 0; page < MAX_PARTICIPANT_PAGES; page += 1) {
    const data = await fetchJson(route`/rest/servicedeskapi/request/${requestKey}/participant?start=${start}&limit=50`);
    const values = Array.isArray(data?.values) ? data.values : [];
    ids.push(...values.map((u) => u?.accountId));
    if (data?.isLastPage !== false || values.length === 0) return ids;
    start += values.length;
  }
  return ids;
};

const resolver = new Resolver();

resolver.define('getCaseView', async ({ context }) => {
  try {
    const viewerAccountId = context?.accountId;
    const requestKey = context?.extension?.request?.key;
    if (!isValidIssueKey(requestKey)) return DENIED;

    const request = await fetchJson(route`/rest/servicedeskapi/request/${requestKey}`);
    const allowed = canViewCase({
      viewerAccountId,
      reporterAccountId: request?.reporter?.accountId,
      participantAccountIds: await fetchParticipantIds(requestKey),
    });
    if (!allowed) {
      console.warn('getCaseView: access denied');
      return DENIED;
    }
    return { visible: true, requestKey, message: 'ProofPass: your case view (PHASE 0 SPIKE)' };
  } catch (error) {
    console.error('getCaseView failed:', error instanceof Error ? error.message : 'Unknown error');
    return DENIED;
  }
});

export const handler = resolver.getDefinitions();
