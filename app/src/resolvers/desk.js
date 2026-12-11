// Today's Desk resolver: Forge wiring only. All logic lives in desk-core.js (injected, unit-tested).
// - Jira calls run AS THE USER (agent check, case search, issue property read/write).
// - Official sources: allowlisted host only, honest User-Agent, one attempt, no retries (D-019).
// - Forge KVS: public pack data only (source states, rule versions, change events, rate-limit counters).
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs as forgeKvs } from '@forge/kvs';
import { makeStore } from './kvs-store.js';
import { ALLOWED_HOST, isBlockedResponse } from '../domain/sources.js';
import { buildCasesJql } from '../domain/desk.js';
import { makeDeskHandlers, scheduledCheck } from './desk-core.js';
import { USER_AGENT } from './live-check.js';
import { CASE_PROPERTY, RECEIPTS_PROPERTY, MAX_CASES } from './impact-core.js';
import { PROJECT_KEY } from '../domain/config.js';
import { STUDENT_UPDATES_PROPERTY } from '../engine/student-updates.js';
import { getPack, DEFAULT_PACK_ID } from '../packs/index.js';

const FETCH_TIMEOUT_MS = 15000;
export const kvs = makeStore(forgeKvs);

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
  // First-run guard: only a clear 404 means the project is missing; any other answer is treated as unknown (not blocking).
  projectExists: async (key) => {
    if (!PROJECT_KEY.test(key)) return false;
    const r = await jiraJson(route`/rest/api/3/project/${key}`);
    if (r.status === 404) return false;
    if (!r.ok) throw new Error('project check HTTP ' + r.status);
    return true;
  },
  // Setup screen: projects the CALLER can see (read:jira-work). First 300 only; key, name and type, nothing else.
  listProjects: async () => {
    const out = [];
    for (let start = 0; start < 300; start += 100) {
      const r = await jiraJson(route`/rest/api/3/project/search?startAt=${start}&maxResults=100&orderBy=name`);
      if (!r.ok) throw new Error(`project list HTTP ${r.status}`);
      for (const p of r.json?.values ?? []) if (PROJECT_KEY.test(p?.key ?? '')) out.push({ key: p.key, name: String(p.name ?? p.key).slice(0, 80), type: p.projectTypeKey ?? null });
      if (r.json?.isLast !== false) break;
    }
    return out;
  },
  // Site admin (global ADMINISTER permission), for the demo-metrics reset (D-031). Fails closed.
  isSiteAdmin: async () => {
    const r = await jiraJson(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
    return Boolean(r.ok && r.json?.permissions?.ADMINISTER?.havePermission === true);
  },
  searchCases: async (projectKey) => {
    const jql = buildCasesJql(projectKey);
    const r = await jiraJson(route`/rest/api/3/search/jql?jql=${jql}&maxResults=${MAX_CASES}&fields=status&properties=${CASE_PROPERTY},${RECEIPTS_PROPERTY},${STUDENT_UPDATES_PROPERTY}`);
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
  // Phase 2 Part 1 (write:jira-work, D-027): receipts property, follow-up task (configured project), link, INTERNAL comment.
  getIssueProperty: async (key, prop) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}/properties/${prop}`);
    return { ok: r.ok, status: r.status, value: r.json?.value ?? null };
  },
  putIssueProperty: async (key, prop, value) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}/properties/${prop}`, { method: 'PUT', body: JSON.stringify(value) });
    return { ok: r.ok, status: r.status };
  },
  findTasksByLabel: async (label, taskProjectKey) => {
    if (!/^ppkey-[0-9a-f]{12}$/.test(label)) throw new Error('invalid idempotency label');
    if (!PROJECT_KEY.test(taskProjectKey)) throw new Error('invalid task project key');
    const jql = `project = "${taskProjectKey}" AND labels = "${label}" ORDER BY created ASC`;
    const r = await jiraJson(route`/rest/api/3/search/jql?jql=${jql}&maxResults=5&fields=created`);
    if (!r.ok) throw new Error(`label search failed (HTTP ${r.status})`); // never treat a failed search as "no task"
    return (r.json?.issues ?? []).map((i) => ({ key: i.key }));
  },
  issueExists: async (key, idempotencyKey, taskProjectKey) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}?fields=project&properties=proofpass.task`);
    if (r.status === 404) return false;
    if (!r.ok) throw new Error(`task check failed (HTTP ${r.status})`);
    return r.json?.fields?.project?.key === taskProjectKey && r.json?.properties?.['proofpass.task']?.idempotencyKey === idempotencyKey;
  },
  createIssue: async ({ fields, properties }) => {
    const r = await jiraJson(route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify({ fields, properties }) });
    return { ok: r.ok, status: r.status, key: r.json?.key ?? null };
  },
  // Sample cases (D-046): label-scoped search, issue types of the project, delete. Existing scopes only.
  searchSamples: async (projectKey) => {
    if (!PROJECT_KEY.test(projectKey)) return [];
    const jql = `project = "${projectKey}" AND labels = "proofpass-sample" ORDER BY created ASC`;
    const r = await jiraJson(route`/rest/api/3/search/jql?jql=${jql}&maxResults=10&fields=summary,labels&properties=${CASE_PROPERTY}`);
    if (!r.ok) throw new Error(`sample search failed (HTTP ${r.status})`);
    return (r.json?.issues ?? []).map((i) => ({ key: i.key, summary: i.fields?.summary ?? '', labels: i.fields?.labels ?? [], caseLabel: i.properties?.[CASE_PROPERTY]?.label ?? null }));
  },
  getCaseIssue: async (key) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}?fields=status&properties=${CASE_PROPERTY},${RECEIPTS_PROPERTY},${STUDENT_UPDATES_PROPERTY}`);
    return r.ok ? r.json : null;
  },
  getSample: async (key) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}?fields=summary,labels&properties=${CASE_PROPERTY}`);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`sample read HTTP ${r.status}`);
    return { key: r.json.key, summary: r.json.fields?.summary ?? '', labels: r.json.fields?.labels ?? [], caseLabel: r.json.properties?.[CASE_PROPERTY]?.label ?? null };
  },
  listIssueTypes: async (projectKey) => {
    const r = await jiraJson(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
    if (!r.ok) throw new Error(`issue types HTTP ${r.status}`);
    return r.json?.issueTypes ?? r.json?.values ?? [];
  },
  deleteIssue: async (key) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}`, { method: 'DELETE' });
    return { ok: r.ok, status: r.status };
  },
  linkIssues: async (requestKey, taskKey) => {
    const r = await jiraJson(route`/rest/api/3/issueLink`, { method: 'POST', body: JSON.stringify({ type: { name: 'Relates' }, inwardIssue: { key: requestKey }, outwardIssue: { key: taskKey } }) });
    return { ok: r.ok, status: r.status };
  },
  addComment: async (key, body) => {
    const r = await jiraJson(route`/rest/api/3/issue/${key}/comment`, { method: 'POST', body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status, id: r.json?.id ?? null };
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
for (const name of ['getDesk', 'checkNow', 'saveCaseFacts', 'saveChecklistItem', 'writeDossier', 'decideImpact', 'draftStudentUpdate', 'publishStudentUpdate', 'resetDemoMetrics', 'loadSampleCases', 'removeSampleCases', 'getSetup', 'saveSetup', 'getHandCheckInfo', 'recordHandCheck', 'clearHandCheck']) resolver.define(name, handlers[name]);
export const handler = resolver.getDefinitions();

// scheduledTrigger (daily): no user, no Jira; respects the same cooldown.
export const dailySourceCheck = async () => {
  try {
    await scheduledCheck(baseDeps());
  } catch (error) {
    console.error('dailySourceCheck failed:', error instanceof Error ? error.message : 'Unknown error');
  }
};
