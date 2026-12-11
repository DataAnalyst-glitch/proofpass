// Today's Desk resolver handlers. No Forge imports: Jira, Confluence, fetch, KVS and clock are injected
// (resolvers/desk.js wires the real ones), so every handler is unit-tested (P360-19).
// Every handler first checks, SERVER-SIDE, that the caller is a licensed agent of the service project the
// page is opened in (P360-17). Fails closed. The project key comes from the invocation context only.
import { requireAgent, rateLimit, NOT_AGENT } from '../domain/guard.js';
import { checkSetup, buildSetupChecklist } from '../domain/setup.js';
import { loadConfig, saveConfig, validateConfig, COUNTRIES, GREETINGS } from '../domain/config.js';
import { buildDesk } from '../domain/desk-model.js';
import { buildDossierBody, planDossierWrite, DOSSIER_SPACE_KEY, DOSSIER_TITLE } from '../domain/dossier.js';
import { runLiveCheck, loadEngineState } from './live-check.js';
import { toCaseRecords, saveCaseFacts, saveChecklistItem } from './impact-core.js';
import { decideImpact, loadAggregates, signingKey } from './review-core.js';
import { loadSampleCases, removeSampleCases, sampleStatus, markerKey } from './sample-core.js';
import { loadHandRecords, handCheckInfo, recordHandCheck, clearHandCheck } from './hand-verify-core.js';
import { draftStudentUpdate, publishStudentUpdate, resetDemoMetrics } from './student-core.js';
import { DRAFT_PROPERTY, readDraftMarker } from '../engine/draft-marker.js';

export const WRITE_LIMIT = Object.freeze({ name: 'case-write', limit: 20, windowMs: 60 * 1000 });
export const SETUP_LIMIT = Object.freeze({ name: 'setup-write', limit: 10, windowMs: 60 * 1000 });
export const HAND_LIMIT = Object.freeze({ name: 'hand-write', limit: 10, windowMs: 60 * 1000 });
export const DOSSIER_LIMIT = Object.freeze({ name: 'dossier-write', limit: 3, windowMs: 60 * 1000 });

const GREETING_OPTIONS = Object.entries(GREETINGS).map(([id, g]) => ({ id, label: g.label }));
const voiceOf = (config) => ({ greetingStyle: config.greetingStyle, signOff: config.signOff });
const errorMessage = (e) => (e instanceof Error ? e.message.slice(0, 200) : 'Unknown error');

// deps: { pack, kvs, now, log, fetchPage, allowedHost,
//   jira: { getMyPermissions(projectKey, perms), searchCases(projectKey), getProperty(key), putProperty(key, value) },
//   confluence: { findSpace(key), findPage(spaceId, title), createPage(spaceId, title, body), updatePage(id, title, body, version) } }
export const makeDeskHandlers = (deps) => {
  const { pack, kvs, now, log = () => {}, jira } = deps;

  // getDesk answers a wrong project with the friendly setup message itself; every other handler refuses it here.
  const agentOnly = (name, fn, { anyProject = false } = {}) => async ({ payload, context } = {}) => {
    const projectKey = context?.extension?.project?.key;
    const gate = await requireAgent({ projectKey, getMyPermissions: jira.getMyPermissions });
    if (!gate.ok) {
      log(`${name}: refused (${gate.reason})`);
      return NOT_AGENT;
    }
    try {
      const config = await loadConfig(kvs);
      if (!anyProject && projectKey !== config.caseProjectKey) {
        log(`${name}: refused (not the configured case project)`);
        return { error: `ProofPass is set up for the project ${config.caseProjectKey}. Open Today's Desk from that project.`, code: 'wrong_project' };
      }
      return await fn({ payload: payload ?? {}, projectKey, config });
    } catch (error) {
      log(`${name} failed: ${errorMessage(error)}`);
      return { error: 'ProofPass could not complete this request. No data was changed.' };
    }
  };

  const desk = async (projectKey) => {
    const { changes, sourceStates } = await loadEngineState({ pack, kvs });
    const found = await jira.searchCases(projectKey);
    // Jira's search index lags after creation (seen live): sample cases this install just created are read directly.
    const have = new Set((found?.issues ?? []).map((i) => i.key));
    const marked = jira.getCaseIssue ? ((await kvs.get(markerKey(projectKey)))?.keys ?? []).filter((k) => !have.has(k)).slice(0, 3) : [];
    const extra = (await Promise.all(marked.map((k) => jira.getCaseIssue(k).catch(() => null)))).filter(Boolean);
    const cases = toCaseRecords({ issues: [...(found?.issues ?? []), ...extra] });
    const out = buildDesk({ pack, changes, sourceStates, cases, now: now(), aggregates: await loadAggregates(kvs, pack.packId), receiptKey: await signingKey(kvs), handRecords: await loadHandRecords(kvs, pack), alertDays: (await loadConfig(kvs)).alertDays });
    log(`getDesk pack=${pack.packId} changes=${changes.length} cases=${out.cases.length} needingReview=${out.metrics.casesNeedingReview} reviewed=${out.metrics.ruleChangesReviewed} reVerify=${out.metrics.itemsToReVerify}`);
    return out;
  };

  const limited = async (limit) => {
    const r = await rateLimit({ kvs, ...limit, now });
    return r.ok ? null : { error: `Too many changes in a short time. Try again in ${r.retryAfterSeconds} s.`, code: 'rate_limited', retryAfterSeconds: r.retryAfterSeconds };
  };

  return {
    getDesk: agentOnly('getDesk', async ({ projectKey, config }) => {
      // First-run guard: a site without the configured case / task projects gets one friendly setup message, never an error page.
      const setup = await checkSetup({ projectKey, config, projectExists: jira.projectExists });
      if (setup?.blocking) {
        log('getDesk: setup needed (' + (setup.missing.join(',') || 'wrong project') + ')');
        return { setup, consultancyName: config.consultancyName, setupSaved: config.saved };
      }
      const out = await desk(projectKey);
      // Sample-cases helper state: only a count (no keys, no names). A failed lookup never breaks the Desk.
      const samples = await sampleStatus({ projectKey, kvs, jira }).then((x) => ({ count: x.count }), () => ({ count: 0 }));
      const probe = async (key) => { try { return (await jira.projectExists(key)) !== false; } catch { return null; } };
      const setupChecklist = buildSetupChecklist({
        config,
        caseProjectExists: await probe(config.caseProjectKey),
        taskProjectExists: await probe(config.taskProjectKey),
        realCases: out.cases.filter((c) => !c.sampleData).length,
        sampleCases: out.cases.filter((c) => c.sampleData).length,
      });
      return { ...out, consultancyName: config.consultancyName, setupSaved: config.saved, setupChecklist, sampleCases: samples, ...(setup ? { setup } : {}) };
    }, { anyProject: true }),

    // Manual "Check now" (D-019): agents only, only outside the per-source cooldown, one attempt per source.
    checkNow: agentOnly('checkNow', async ({ projectKey }) => {
      const run = await runLiveCheck({ pack, fetchPage: deps.fetchPage, allowedHost: deps.allowedHost, kvs, now, log, trigger: 'manual' });
      if (run.attempted === 0) {
        const next = run.results.map((r) => r.nextAllowedAt).filter(Boolean).sort()[0] ?? null;
        return { refused: true, code: 'cooldown', nextAllowedAt: next, message: 'Official sources were checked recently. The next live check is allowed after the cooldown.' };
      }
      return { check: run.results, desk: await desk(projectKey) };
    }),

    saveCaseFacts: agentOnly('saveCaseFacts', async ({ payload, projectKey }) => {
      const limitedOut = await limited(WRITE_LIMIT);
      if (limitedOut) return limitedOut;
      const r = await saveCaseFacts({ pack, projectKey, requestKey: payload.requestKey, facts: payload.facts, getProperty: jira.getProperty, putProperty: jira.putProperty });
      log(`saveCaseFacts ${r.saved ? 'saved' : 'refused'}`);
      return r.saved ? { saved: true, requestKey: r.requestKey } : { error: r.error, errorCount: r.errors?.length ?? 0 };
    }),

    saveChecklistItem: agentOnly('saveChecklistItem', async ({ payload, projectKey }) => {
      const limitedOut = await limited(WRITE_LIMIT);
      if (limitedOut) return limitedOut;
      const r = await saveChecklistItem({ pack, projectKey, requestKey: payload.requestKey, itemId: payload.itemId, status: payload.status, now, getProperty: jira.getProperty, putProperty: jira.putProperty });
      log(`saveChecklistItem ${r.saved ? 'saved' : 'refused'}`);
      return r;
    }),

    // Review flow (Phase 2 Part 1): Confirm / Correct / Reject one impact. Agent-only, rate-limited.
    decideImpact: agentOnly('decideImpact', async ({ payload, projectKey }) => {
      const limitedOut = await limited(WRITE_LIMIT);
      if (limitedOut) return limitedOut;
      const r = await decideImpact({ pack, projectKey, payload, kvs, now, log, jira });
      if (!r.saved && !r.alreadyDecided) log(`decideImpact refused${r.code ? ` (${r.code})` : ''}`);
      return r;
    }),

    // Student updates (Phase 2 Part 2): deterministic drafts (read-only) and the explicit Approve & publish.
    draftStudentUpdate: agentOnly('draftStudentUpdate', async ({ payload, projectKey, config }) => {
      const r = await draftStudentUpdate({ pack, payload, projectKey, desk, consultancyName: config.consultancyName, voice: voiceOf(config) });
      if (r.error) return r;
      // D-058: was a draft prepared through the Rovo agent? (a marker only; the text above is always rebuilt by code)
      const got = jira.getIssueProperty ? await Promise.resolve(jira.getIssueProperty(payload.requestKey, DRAFT_PROPERTY)).catch(() => null) : null;
      const marker = got?.ok ? readDraftMarker(got.value, payload.requestKey) : null;
      return { ...r, preparedByAgent: marker ? { preparedOn: marker.preparedAt.slice(0, 10) } : null };
    }),
    publishStudentUpdate: agentOnly('publishStudentUpdate', async ({ payload, projectKey, config }) => {
      const limitedOut = await limited(WRITE_LIMIT);
      if (limitedOut) return limitedOut;
      const r = await publishStudentUpdate({ pack, payload, projectKey, kvs, now, log, jira, desk, consultancyName: config.consultancyName, voice: voiceOf(config) });
      if (!r.published && !r.alreadyPublished) log(`publishStudentUpdate refused${r.code ? ` (${r.code})` : ''}`);
      return r;
    }),
    // D-031: agent AND site admin; typed confirmation. SAMPLE aggregates only.
    resetDemoMetrics: agentOnly('resetDemoMetrics', async ({ payload }) => {
      const limitedOut = await limited(DOSSIER_LIMIT);
      if (limitedOut) return limitedOut;
      return resetDemoMetrics({ pack, payload, kvs, log, jira });
    }),

    // First-run helper: at most 3 SAMPLE DATA cases, label-checked, idempotent, reversible. Agents only, rate-limited.
    loadSampleCases: agentOnly('loadSampleCases', async ({ projectKey, config }) => {
      if (projectKey !== config.caseProjectKey) return { ok: false, error: `Sample cases can only be loaded in the ${config.caseProjectKey} project.`, code: 'wrong_project' };
      const limitedOut = await limited(DOSSIER_LIMIT);
      if (limitedOut) return limitedOut;
      return loadSampleCases({ pack, projectKey, kvs, now, log, jira });
    }),
    removeSampleCases: agentOnly('removeSampleCases', async ({ projectKey, config }) => {
      if (projectKey !== config.caseProjectKey) return { ok: false, error: `Sample cases can only be loaded in the ${config.caseProjectKey} project.`, code: 'wrong_project' };
      const limitedOut = await limited(DOSSIER_LIMIT);
      if (limitedOut) return limitedOut;
      return removeSampleCases({ projectKey, kvs, now, log, jira });
    }),

    // ProofPass Setup (Phase 1). NOT agent-gated (a Jira admin may not be a service agent): both handlers decide
    // SERVER-SIDE with the Jira ADMINISTER permission of the calling user. Non-admins only learn whether setup is saved.
    getSetup: async ({ context } = {}) => {
      try {
        const config = await loadConfig(kvs);
        const isAdmin = await jira.isSiteAdmin().catch(() => false);
        const view = { consultancyName: config.consultancyName, caseProjectKey: config.caseProjectKey, taskProjectKey: config.taskProjectKey, country: config.country, signOff: config.signOff, greetingStyle: config.greetingStyle, alertDays: config.alertDays };
        // Non-admins get the saved values read-only (business settings, no personal data), never the project list.
        if (!isAdmin) return { isAdmin: false, saved: config.saved, config: view, greetings: GREETING_OPTIONS };
        const projects = await jira.listProjects().catch(() => null);
        return { isAdmin: true, saved: config.saved, config: view, greetings: GREETING_OPTIONS, projects, countries: COUNTRIES, openedFrom: context?.extension?.project?.key ?? null };
      } catch (error) {
        log(`getSetup failed: ${errorMessage(error)}`);
        return { error: 'ProofPass could not load the setup. Nothing was changed.' };
      }
    },
    saveSetup: async ({ payload, context } = {}) => {
      try {
        if (!(await jira.isSiteAdmin().catch(() => false))) {
          log('saveSetup: refused (not_admin)');
          return { error: 'Only a Jira admin can change ProofPass Setup.', code: 'not_admin' };
        }
        const v = validateConfig(payload ?? {});
        if (!v.ok) return { error: v.error, code: 'invalid' };
        const { caseProjectKey, taskProjectKey } = v.config;
        if (caseProjectKey === taskProjectKey) return { error: 'Use two different projects: one for cases and one for follow-up tasks.', code: 'invalid' };
        const projects = await jira.listProjects().catch(() => null);
        if (!projects) return { error: 'ProofPass could not read the Jira project list. Nothing was saved; try again.', code: 'projects_unavailable' };
        const caseProject = projects.find((p) => p.key === caseProjectKey);
        if (!caseProject) return { error: `The project ${caseProjectKey} was not found on this site.`, code: 'invalid' };
        if (caseProject.type !== 'service_desk') return { error: `${caseProjectKey} is not a Jira Service Management project. Cases must be requests in a service project.`, code: 'invalid' };
        if (!projects.some((p) => p.key === taskProjectKey)) return { error: `The project ${taskProjectKey} was not found on this site.`, code: 'invalid' };
        const limitedOut = await limited(SETUP_LIMIT);
        if (limitedOut) return limitedOut;
        await saveConfig(kvs, v.config);
        log(`saveSetup saved caseProject=${caseProjectKey} taskProject=${taskProjectKey} country=${v.config.country}`);
        return { ok: true, config: v.config, openedFrom: context?.extension?.project?.key ?? null, needsReopen: (context?.extension?.project?.key ?? null) !== caseProjectKey };
      } catch (error) {
        log(`saveSetup failed: ${errorMessage(error)}`);
        return { error: 'ProofPass could not save the setup. Nothing was changed.' };
      }
    },

    // Counsellor hand verification (Phase 3, D-050): agents only (server-side), rate-limited, no personal data stored.
    getHandCheckInfo: agentOnly('getHandCheckInfo', async ({ payload }) => (pack.sources.some((s) => s.sourceId === payload.sourceId) ? handCheckInfo(pack, payload.sourceId) : { error: 'Unknown source.', code: 'invalid' }), { anyProject: true }),
    recordHandCheck: agentOnly('recordHandCheck', async ({ payload }) => {
      const limitedOut = await limited(HAND_LIMIT);
      if (limitedOut) return limitedOut;
      return recordHandCheck({ pack, payload, kvs, now, log });
    }),
    // Demo re-run: clears the record. Agent AND Jira admin.
    clearHandCheck: agentOnly('clearHandCheck', async ({ payload }) => {
      if (!(await jira.isSiteAdmin().catch(() => false))) return { error: 'Only a Jira admin can clear a recorded check.', code: 'not_admin' };
      const limitedOut = await limited(HAND_LIMIT);
      if (limitedOut) return limitedOut;
      return clearHandCheck({ pack, payload, kvs, log });
    }),

    writeDossier: agentOnly('writeDossier', async () => {
      const limitedOut = await limited(DOSSIER_LIMIT);
      if (limitedOut) return limitedOut;
      const { changes, sourceStates } = await loadEngineState({ pack, kvs });
      const body = buildDossierBody({ pack, sourceStates, changes });
      const c = deps.confluence;
      const space = await c.findSpace(DOSSIER_SPACE_KEY);
      if (!space?.id) return { error: `Confluence space ${DOSSIER_SPACE_KEY} not found or not visible` };
      const existing = await c.findPage(space.id, DOSSIER_TITLE);
      const plan = planDossierWrite(existing, body);
      let page = existing;
      if (plan.action === 'create') page = await c.createPage(space.id, DOSSIER_TITLE, body);
      else if (plan.action === 'update') page = await c.updatePage(plan.pageId, DOSSIER_TITLE, body, plan.nextVersion);
      log(`writeDossier ${plan.action}`);
      return { action: plan.action, pageId: String(page.id), version: page?.version?.number ?? plan.version ?? plan.nextVersion ?? 1, url: page?.url ?? null };
    }),
  };
};

// Scheduled trigger (once a day, D-019): same pipeline, same cooldown, no Jira access, no user context.
export const scheduledCheck = (deps) => runLiveCheck({ ...deps, trigger: 'scheduled' });
