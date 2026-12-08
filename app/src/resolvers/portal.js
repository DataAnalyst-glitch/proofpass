// Student portal request panel resolver: shows counsellor-published updates (Phase 2 Part 2).
// Authorization is decided here, server-side, before any case data is returned:
// - viewer = context.accountId from the Forge invocation context (not the payload)
// - request key = context.extension.request.key (not the payload)
// - reporter and participants are read asApp, so the result does not depend on
//   what the viewer can see; the viewer must be the reporter or a participant.
// Organisation-shared visibility is intentionally NOT accepted.
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { getCaseView, DENIED } from '../domain/case-view.js';
import { STUDENT_UPDATES_PROPERTY } from '../engine/index.js';
import { getPack, DEFAULT_PACK_ID } from '../packs/index.js';
import { kvs } from './desk.js';
import { signingKey } from './review-core.js';

const MAX_PARTICIPANT_PAGES = 10;

const fetchJson = async (path) => {
  const response = await api.asApp().requestJira(path, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`JSM API HTTP ${response.status}`);
  return response.json();
};

const jsm = {
  getReporterAccountId: async (requestKey) =>
    (await fetchJson(route`/rest/servicedeskapi/request/${requestKey}`))?.reporter?.accountId,
  getParticipantAccountIds: async (requestKey) => {
    const ids = [];
    let start = 0;
    for (let page = 0; page < MAX_PARTICIPANT_PAGES; page += 1) {
      const data = await fetchJson(
        route`/rest/servicedeskapi/request/${requestKey}/participant?start=${start}&limit=50`,
      );
      const values = Array.isArray(data?.values) ? data.values : [];
      ids.push(...values.map((u) => u?.accountId));
      if (data?.isLastPage !== false || values.length === 0) return ids;
      start += values.length;
    }
    return ids;
  },
  // Read asApp AFTER the reporter/participant check; only signed updates are shown (see case-view.js).
  getStudentUpdates: async (requestKey) => {
    const response = await api.asApp().requestJira(route`/rest/api/3/issue/${requestKey}/properties/${STUDENT_UPDATES_PROPERTY}`, { headers: { Accept: 'application/json' } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`property HTTP ${response.status}`);
    return (await response.json())?.value ?? null;
  },
};

const resolver = new Resolver();

resolver.define('getCaseView', async ({ context }) => {
  try {
    const result = await getCaseView(
      { viewerAccountId: context?.accountId, requestKey: context?.extension?.request?.key },
      jsm,
      { key: await signingKey(kvs), allowedHosts: getPack(DEFAULT_PACK_ID).allowedHosts },
    );
    if (!result.visible) console.warn('getCaseView: access denied or unavailable');
    else console.log(`getCaseView updates=${result.updates.length}`);
    return result;
  } catch (error) {
    console.error('getCaseView failed:', error instanceof Error ? error.message : 'Unknown error');
    return DENIED;
  }
});

export const handler = resolver.getDefinitions();
