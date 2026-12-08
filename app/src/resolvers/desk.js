// Today's Desk resolver (PHASE 0 SPIKE).
// - getRecentRequests: 5 most recent requests in the current project (asUser).
// - checkSources: fetch official AU 500 sources (allowlisted host only), hash the
//   normalised main text, store public metadata in Forge KVS (no personal data, D-009).
// - writeDossier: create/update ONE Confluence page in PPDOS from stored records
//   (asUser: the counsellor who clicks is the author; idempotent, never duplicates).
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { buildRecentRequestsJql, toDeskRows, DESK_LIMIT } from '../domain/desk.js';
import { SOURCES, ALLOWED_HOST, extractMainText, buildSourceRecord, isBlockedResponse } from '../domain/sources.js';
import { DOSSIER_SPACE_KEY, DOSSIER_TITLE, buildDossierBody, planDossierWrite } from '../domain/dossier.js';
import { buildCasesJql } from '../domain/desk.js';
import { runImpactCheck, saveCaseFacts, CASE_PROPERTY, MAX_CASES } from './impact-core.js';
import { getPack, DEFAULT_PACK_ID } from '../packs/index.js';

const FETCH_TIMEOUT_MS = 10000;
const sourceKey = (sourceId) => `source:${sourceId}`;
const DOSSIER_PAGE_KEY = 'dossier:au500:pageId';

const errorMessage = (error) => (error instanceof Error ? error.message : 'Unknown error');

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout after ${ms} ms`)), ms))]);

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
    console.error('getRecentRequests failed:', errorMessage(error));
    return { error: errorMessage(error) };
  }
});

const fetchSource = async (source) => {
  const fetchedAt = new Date().toISOString();
  if (new URL(source.url).host !== ALLOWED_HOST) {
    return { record: buildSourceRecord({ source, fetchedAt, error: 'host not allowlisted' }), blocked: false };
  }
  try {
    const response = await withTimeout(
      api.fetch(source.url, { headers: { Accept: 'text/html', 'User-Agent': 'ProofPass-Forge-app/0.1 (official source check)' } }),
      FETCH_TIMEOUT_MS,
    );
    const html = await response.text();
    const headers = { 'last-modified': response.headers.get('last-modified'), etag: response.headers.get('etag') };
    if (!response.ok || isBlockedResponse(response.status, html)) {
      return {
        record: buildSourceRecord({ source, httpStatus: response.status, text: null, headers, fetchedAt, error: `HTTP ${response.status} or blocked/challenge page` }),
        blocked: isBlockedResponse(response.status, html),
      };
    }
    const text = extractMainText(html);
    return { record: buildSourceRecord({ source, httpStatus: response.status, text, headers, fetchedAt }), blocked: false };
  } catch (error) {
    return { record: buildSourceRecord({ source, fetchedAt, error: errorMessage(error) }), blocked: false };
  }
};

resolver.define('checkSources', async () => {
  try {
    const results = [];
    for (const source of SOURCES) {
      const previous = await kvs.get(sourceKey(source.sourceId));
      const { record, blocked } = await fetchSource(source);
      await kvs.set(sourceKey(source.sourceId), record);
      console.log('checkSources', record.sourceId, record.httpStatus, record.sha256 ? record.sha256.slice(0, 12) : 'no-hash');
      results.push({
        ...record,
        blocked,
        previousSha256: previous?.sha256 ?? null,
        unchangedSincePrevious: Boolean(previous?.sha256 && record.sha256 && previous.sha256 === record.sha256),
      });
    }
    return { results };
  } catch (error) {
    console.error('checkSources failed:', errorMessage(error));
    return { error: errorMessage(error) };
  }
});

resolver.define('getSources', async () => {
  try {
    const results = [];
    for (const source of SOURCES) {
      const record = await kvs.get(sourceKey(source.sourceId));
      if (record) results.push(record);
    }
    return { results };
  } catch (error) {
    console.error('getSources failed:', errorMessage(error));
    return { error: errorMessage(error) };
  }
});

const confluenceJson = async (path, options = {}) => {
  const response = await api.asUser().requestConfluence(path, {
    ...options,
    headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Confluence HTTP ${response.status}: ${JSON.stringify(data?.errors ?? data?.message ?? '').slice(0, 200)}`);
  return data;
};

resolver.define('writeDossier', async () => {
  try {
    const records = [];
    for (const source of SOURCES) {
      const record = await kvs.get(sourceKey(source.sourceId));
      if (record) records.push(record);
    }
    const body = buildDossierBody(records);

    const spaces = await confluenceJson(route`/wiki/api/v2/spaces?keys=${DOSSIER_SPACE_KEY}`);
    const space = spaces?.results?.[0];
    if (!space?.id) return { error: `Confluence space ${DOSSIER_SPACE_KEY} not found or not visible` };

    const found = await confluenceJson(
      route`/wiki/api/v2/pages?space-id=${space.id}&title=${DOSSIER_TITLE}&body-format=storage&status=current&limit=5`,
    );
    const existing = found?.results?.[0] ?? null;
    const plan = planDossierWrite(existing, body);

    let page = existing;
    if (plan.action === 'create') {
      page = await confluenceJson(route`/wiki/api/v2/pages`, {
        method: 'POST',
        body: JSON.stringify({ spaceId: space.id, status: 'current', title: DOSSIER_TITLE, body: { representation: 'storage', value: body } }),
      });
    } else if (plan.action === 'update') {
      page = await confluenceJson(route`/wiki/api/v2/pages/${plan.pageId}`, {
        method: 'PUT',
        body: JSON.stringify({
          id: plan.pageId,
          status: 'current',
          title: DOSSIER_TITLE,
          body: { representation: 'storage', value: body },
          version: { number: plan.nextVersion, message: 'ProofPass source check (PHASE 0 SPIKE)' },
        }),
      });
    }
    await kvs.set(DOSSIER_PAGE_KEY, String(page.id));
    const base = found?._links?.base ?? page?._links?.base ?? '';
    return {
      action: plan.action,
      pageId: String(page.id),
      version: page?.version?.number ?? plan.version ?? null,
      url: page?._links?.webui ? `${base}${page._links.webui}` : null,
      sourcesIncluded: records.length,
    };
  } catch (error) {
    console.error('writeDossier failed:', errorMessage(error));
    return { error: errorMessage(error) };
  }
});

// ---------- PHASE 1 PREVIEW: impact check + case facts (P360-23/24/25) ----------
// Case facts: Jira issue property `proofpass.case` only (asUser). Forge KVS: public pack data only.
const IMPACT_FETCH_TIMEOUT_MS = 15000;

const fetchPage = async (url) => {
  // The timeout covers the headers AND the body read (security review MEDIUM 1).
  // Oversized bodies are refused in impact-core.checkSource (MAX_HTML_CHARS).
  return withTimeout(
    (async () => {
      const response = await api.fetch(url, { headers: { Accept: 'text/html', 'User-Agent': 'ProofPass-Forge-app/0.1 (official source check)' } });
      const html = await response.text();
      return { ok: response.ok, status: response.status, html, blocked: isBlockedResponse(response.status, html) };
    })(),
    IMPACT_FETCH_TIMEOUT_MS,
  );
};

const searchCases = async (projectKey) => {
  const jql = buildCasesJql(projectKey);
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=${MAX_CASES}&fields=status&properties=${CASE_PROPERTY}`, {
      headers: { Accept: 'application/json' },
    });
  if (!response.ok) throw new Error(`Jira search failed (HTTP ${response.status})`);
  return response.json();
};

resolver.define('runImpactCheck', async ({ context }) => {
  try {
    return await runImpactCheck({
      pack: getPack(DEFAULT_PACK_ID),
      projectKey: context?.extension?.project?.key,
      fetchPage,
      allowedHost: ALLOWED_HOST,
      kvs,
      searchCases,
      now: () => new Date().toISOString(),
      log: (line) => console.log(line),
    });
  } catch (error) {
    console.error('runImpactCheck failed:', errorMessage(error));
    return { error: errorMessage(error) };
  }
});

// Explicit counsellor action only (called from the desk UI). Never called automatically.
resolver.define('saveCaseFacts', async ({ payload, context }) => {
  try {
    const result = await saveCaseFacts({
      pack: getPack(DEFAULT_PACK_ID),
      projectKey: context?.extension?.project?.key,
      requestKey: payload?.requestKey,
      facts: payload?.facts,
      putProperty: async (key, value) => {
        const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`, {
          method: 'PUT',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(value),
        });
        return { ok: res.ok, status: res.status };
      },
    });
    console.log('saveCaseFacts', result.saved ? 'saved' : 'refused');
    return result;
  } catch (error) {
    console.error('saveCaseFacts failed:', errorMessage(error));
    return { error: errorMessage(error) };
  }
});

export const handler = resolver.getDefinitions();
