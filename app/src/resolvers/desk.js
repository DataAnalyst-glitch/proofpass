// Today's Desk resolver: Forge wiring only. All logic lives in desk-core.js (injected, unit-tested).
// - Jira calls run AS THE USER (agent check, case search, issue property read/write).
// - Official sources: allowlisted host only, honest User-Agent, one attempt, no retries (D-019).
// - Forge KVS: public pack data only (source states, rule versions, change events, rate-limit counters).
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { ALLOWED_HOST, isBlockedResponse } from '../domain/sources.js';
import { buildCasesJql } from '../domain/desk.js';
import { makeDeskHandlers, scheduledCheck } from './desk-core.js';
import { USER_AGENT } from './live-check.js';
import { CASE_PROPERTY, MAX_CASES } from './impact-core.js';
import { getPack, DEFAULT_PACK_ID } from '../packs/index.js';

const FETCH_TIMEOUT_MS = 15000;

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout after ${ms} ms`)), ms))]);

// The timeout covers the headers AND the body read. Oversized bodies are refused in checkSource.
export const fetchPage = async (url) =>
  withTimeout(
    (async () => {
      const response = await api.fetch(url, { headers: { Accept: 'text/html', 'User-Agent': USER_AGENT } });
      const html = await response.text();
      return { ok: response.ok, status: response.status, html, blocked: isBlockedResponse(response.status, html) };
    })(),
    FETCH_TIMEOUT_MS,
  );

const jiraJson = async (path, options = {}) => {
  const res = await api.asUser().requestJira(path, { ...options, headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
  return { ok: res.ok, status: res.status, json: res.ok && res.status !== 204 ? await res.json().catch(() => null) : null };
};

export const jiraAsUser = {
  getMyPermissions: async (projectKey, permissions) => {
    const r = await jiraJson(route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=${permissions.join(',')}`);
    if (!r.ok) throw new Error(`permission check HTTP ${r.status}`);
    return r.json;
  },
  searchCases: async (projectKey) => {
    const jql = buildCasesJql(projectKey);
    const r = await jiraJson(route`/rest/api/3/search/jql?jql=${jql}&maxResults=${MAX_CASES}&fields=status&properties=${CASE_PROPERTY}`);
    if (!r.ok) throw new Error(`Jira search failed (HTTP ${r.status})`);
    return r.json;
  },
  getProperty: async (key) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`);
    return { ok: r.ok, status: r.status, value: r.json?.value ?? null };
  },
  putProperty: async (key, value) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`, { method: 'PUT', body: JSON.stringify(value) });
    return { ok: r.ok, status: r.status };
  },
};

const confluenceJson = async (path, options = {}) => {
  const response = await api.asUser().requestConfluence(path, {
    ...options,
    headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Confluence HTTP ${response.status}`);
  return data;
};

const pageOut = (page, base) => ({ ...page, url: page?._links?.webui ? `${base ?? page?._links?.base ?? ''}${page._links.webui}` : null });

const confluence = {
  findSpace: async (key) => (await confluenceJson(route`/wiki/api/v2/spaces?keys=${key}`))?.results?.[0] ?? null,
  findPage: async (spaceId, title) => {
    const found = await confluenceJson(route`/wiki/api/v2/pages?space-id=${spaceId}&title=${title}&body-format=storage&status=current&limit=5`);
    const page = found?.results?.[0] ?? null;
    return page ? pageOut(page, found?._links?.base) : null;
  },
  createPage: async (spaceId, title, body) =>
    pageOut(await confluenceJson(route`/wiki/api/v2/pages`, { method: 'POST', body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: body } }) })),
  updatePage: async (id, title, body, number) =>
    pageOut(await confluenceJson(route`/wiki/api/v2/pages/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ id, status: 'current', title, body: { representation: 'storage', value: body }, version: { number, message: 'ProofPass: official source status or fingerprint changed' } }),
    })),
};

const baseDeps = () => ({
  pack: getPack(DEFAULT_PACK_ID),
  kvs,
  now: () => new Date().toISOString(),
  log: (line) => console.log(line),
  fetchPage,
  allowedHost: ALLOWED_HOST,
});

const handlers = makeDeskHandlers({ ...baseDeps(), jira: jiraAsUser, confluence });
const resolver = new Resolver();
for (const name of ['getDesk', 'checkNow', 'saveCaseFacts', 'saveChecklistItem', 'writeDossier']) resolver.define(name, handlers[name]);
export const handler = resolver.getDefinitions();

// scheduledTrigger (daily): no user, no Jira; respects the same cooldown.
export const dailySourceCheck = async () => {
  try {
    await scheduledCheck(baseDeps());
  } catch (error) {
    console.error('dailySourceCheck failed:', error instanceof Error ? error.message : 'Unknown error');
  }
};
