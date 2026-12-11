// Rovo action logic with injected Jira/KVS (P360-19 tests). Six read-only (GET) actions plus two confirm-first CREATE actions (D-058).
// - Impact actions are for licensed agents of the ADV service project only (P360-17, fail closed).
// - Case access is checked by reading the issue AS THE CALLING USER: not visible -> refused (R4).
// - Inputs from the LLM are never trusted for authorization; keys are validated.
// - Every output passes the PII guard before it is returned (R4, D-009).
import { caseSnapshot, draftStudentUpdate, findPii, sourcesFromStates, fromSourceState, affectedCasesOutput, explainCaseOutput, caseReceiptsOutput } from '../domain/copilot.js';
import { loadConfig, caseKeyPattern } from '../domain/config.js';
import { loadHandRecords } from '../resolvers/hand-verify-core.js';
import { requireAgent } from '../domain/guard.js';
import { caseProjectNotFound } from '../domain/setup.js';
import { buildDesk } from '../domain/desk-model.js';
import { signingKey, acquire, release, lockKey, ensureFollowUpTask } from '../resolvers/review-core.js';
import { buildDraftMarker, readDraftMarker, DRAFT_PROPERTY, textHash, screenStudentText } from '../engine/index.js';
import { buildStudentDraft, DRAFT_LABEL } from '../domain/student-update.js';
import { loadEngineState } from '../resolvers/live-check.js';
import { toCaseRecords } from '../resolvers/impact-core.js';

const REFUSED = (requestKey, caseKey) => ({ refused: true, requestKey: caseKey.test(requestKey ?? '') ? requestKey : null, reason: 'You do not have access to this case, or it does not exist.' });
const NOT_AGENT = { refused: true, reason: 'Only service desk agents of the ProofPass project can see case impact.' };

export const pickRequestKey = (payload) => {
  const fromInput = typeof payload?.requestKey === 'string' ? payload.requestKey : null;
  const fromContext = typeof payload?.context?.jira?.issueKey === 'string' ? payload.context.jira.issueKey : null;
  return (fromInput ?? fromContext ?? '').trim().toUpperCase();
};

export const guardOutput = (name, output, logError = () => {}) => {
  const pii = findPii(output);
  if (pii.length > 0) {
    logError(`${name}: output blocked by PII guard`, pii.length);
    return { error: 'Output blocked by ProofPass privacy guard.' };
  }
  return output;
};

export const safely = (name, fn, { log = () => {}, logError = () => {} } = {}) => async (payload, context) => {
  try {
    const out = await fn(payload, context);
    log(`${name}: ${out?.refused ? 'refused' : out?.error ? 'error' : 'ok'}`);
    return guardOutput(name, out, logError);
  } catch (error) {
    logError(`${name} failed:`, error instanceof Error ? error.message : 'Unknown error');
    return { error: 'ProofPass could not complete this request. No data was changed.' };
  }
};

// deps: { pack, kvs, jira: { getIssue, getMyPermissions, searchCases }, now: () => Date, log, logError }
export const makeActions = ({ pack, kvs, jira, now, log, logError }) => {
  const opts = { log, logError };
  const readRecords = async () => {
    const { sourceStates } = await loadEngineState({ pack, kvs });
    return Object.values(sourceStates).map(fromSourceState).filter(Boolean);
  };
  // The consultancy's project names come from the saved ProofPass Setup (defaults when none), read on every call.
  const projectKeyNow = async () => (await loadConfig(kvs)).caseProjectKey;
  const deskFor = async () => {
    const { changes, sourceStates } = await loadEngineState({ pack, kvs });
    const cases = toCaseRecords(await jira.searchCases(await projectKeyNow()));
    return buildDesk({ pack, changes, sourceStates, cases, now: now().toISOString(), receiptKey: await signingKey(kvs), alertDays: (await loadConfig(kvs)).alertDays });
  };
  const isAgent = async () => (await requireAgent({ projectKey: await projectKeyNow(), getMyPermissions: jira.getMyPermissions })).ok;

  const acts = {
    getOfficialSources: safely('get-official-sources', async () => {
      const { sourceStates } = await loadEngineState({ pack, kvs });
      return sourcesFromStates(sourceStates, now(), { pack, records: await loadHandRecords(kvs, pack) });
    }, opts),
    getCaseSnapshot: safely('get-case-snapshot', async (payload) => caseSnapshot({ requestKey: pickRequestKey(payload), projectKey: await projectKeyNow() }, jira), opts),
    draftStudentUpdate: safely('draft-student-update', async (payload) => {
      // variant english|simple: the deterministic pack draft (same text the counsellor can publish). Never publishes.
      const variant = typeof payload?.variant === 'string' ? payload.variant.trim().toLowerCase() : '';
      if (variant === 'english' || variant === 'simple') {
        const requestKey = pickRequestKey(payload);
        const config = await loadConfig(kvs);
        const caseKey = caseKeyPattern(config.caseProjectKey);
        if (!caseKey.test(requestKey)) return REFUSED(requestKey, caseKey);
        if (!(await isAgent())) return NOT_AGENT;
        const issue = await jira.getIssue(requestKey).catch(() => null);
        if (!issue?.ok || issue.projectKey !== config.caseProjectKey) return REFUSED(requestKey, caseKey);
        const desk = await deskFor();
        const c = desk.cases.find((x) => x.requestKey === requestKey);
        if (!c) return { requestKey, found: false, reason: 'This case has no ProofPass data yet.' };
        const d = buildStudentDraft({ pack, c, sources: desk.sources, variant, consultancyName: config.consultancyName, greetingStyle: config.greetingStyle, signOff: config.signOff });
        return {
          requestKey,
          label: DRAFT_LABEL,
          variant: d.variant,
          whatTheStudentWouldSee: d.text,
          citations: d.citations,
          published: false,
          publishing: "Nothing has been published. Only a counsellor can publish this text, with 'Approve & publish' in Today's Desk.",
          alreadyPublishedCount: c.studentUpdates.length,
        };
      }
      return draftStudentUpdate(
        { requestKey: pickRequestKey(payload), topic: typeof payload?.topic === 'string' ? payload.topic.trim().toLowerCase() : 'general', projectKey: await projectKeyNow() },
        jira,
        await readRecords(),
        now(),
      );
    }, opts),
    getAffectedCases: safely('get-affected-cases', async (payload) => {
      if (!(await isAgent())) return NOT_AGENT;
      const date = typeof payload?.effectiveFrom === 'string' ? payload.effectiveFrom.trim() : undefined;
      return affectedCasesOutput(await deskFor(), { effectiveFrom: date || undefined });
    }, opts),
    explainCaseImpact: safely('explain-case-impact', async (payload) => {
      const requestKey = pickRequestKey(payload);
      const projectKey = await projectKeyNow();
      const caseKey = caseKeyPattern(projectKey);
      if (!caseKey.test(requestKey)) return REFUSED(requestKey, caseKey);
      if (!(await isAgent())) return NOT_AGENT;
      const issue = await jira.getIssue(requestKey).catch(() => null);
      if (!issue?.ok || issue.projectKey !== projectKey) return REFUSED(requestKey, caseKey);
      return explainCaseOutput(await deskFor(), requestKey);
    }, opts),
    getCaseReceipts: safely('get-case-receipts', async (payload) => {
      const requestKey = pickRequestKey(payload);
      const projectKey = await projectKeyNow();
      const caseKey = caseKeyPattern(projectKey);
      if (!caseKey.test(requestKey)) return REFUSED(requestKey, caseKey);
      if (!(await isAgent())) return NOT_AGENT;
      const issue = await jira.getIssue(requestKey).catch(() => null);
      if (!issue?.ok || issue.projectKey !== projectKey) return REFUSED(requestKey, caseKey);
      return caseReceiptsOutput(await deskFor(), requestKey);
    }, opts),

    // ---- D-058: the two write actions. Confirm-first: without confirm=true NOTHING is written and the agent gets the
    // question to put to the counsellor. They never publish, never record a decision and never change case facts.
    prepareStudentUpdateDraft: safely('prepare-student-update-draft', async (payload) => {
      const requestKey = pickRequestKey(payload);
      const config = await loadConfig(kvs);
      const caseKey = caseKeyPattern(config.caseProjectKey);
      if (!caseKey.test(requestKey)) return REFUSED(requestKey, caseKey);
      if (!(await isAgent())) return NOT_AGENT;
      const issue = await jira.getIssue(requestKey).catch(() => null);
      if (!issue?.ok || issue.projectKey !== config.caseProjectKey) return REFUSED(requestKey, caseKey);
      const desk = await deskFor();
      const c = desk.cases.find((x) => x.requestKey === requestKey);
      if (!c) return { requestKey, saved: false, reason: 'This case has no ProofPass data yet.' };
      if (c.factsStatus !== 'ok') return { requestKey, saved: false, reason: "The case facts are missing or need correcting. A counsellor records them on Today's Desk first." };
      const got = await jira.getIssueProperty(requestKey, DRAFT_PROPERTY);
      if (!got.ok && got.status !== 404) return { error: 'ProofPass could not check for an existing draft. Nothing was changed.' };
      const existing = got.ok ? readDraftMarker(got.value, requestKey) : null;
      if (existing) return { requestKey, draftStatus: 'already saved', preparedOn: existing.preparedAt.slice(0, 10), note: "A draft was already prepared for this case. A counsellor must review and publish it in Today's Desk." };
      if (payload?.confirm !== true) {
        return { requestKey, needsConfirmation: true, confirmationQuestion: `Save a draft student update for ${requestKey}? Nothing is sent to the student.`, note: 'Nothing was saved. Ask the counsellor this question. Only if they answer yes, call this action again with confirm set to true.' };
      }
      const lk = `lock:draft:${requestKey}`;
      const held = await acquire(kvs, lk, () => now().toISOString());
      if (!held) return { requestKey, saved: false, reason: 'Another draft for this case is being saved. Try again in a moment.' };
      try {
        const draft = buildStudentDraft({ pack, c, sources: desk.sources, variant: 'english', consultancyName: config.consultancyName, greetingStyle: config.greetingStyle, signOff: config.signOff });
        if (screenStudentText(draft.text, { allowedUrls: draft.citations.map((x) => x.url) }).length) return { requestKey, saved: false, reason: 'The draft could not be checked. Nothing was saved.' };
        const again = await jira.getIssueProperty(requestKey, DRAFT_PROPERTY);
        if (again.ok && readDraftMarker(again.value, requestKey)) return { requestKey, draftStatus: 'already saved', note: "A draft was already prepared for this case. A counsellor must review and publish it in Today's Desk." };
        const put = await jira.putIssueProperty(requestKey, DRAFT_PROPERTY, buildDraftMarker({ requestKey, preparedAt: now().toISOString(), textHash: textHash(draft.text), sample: c.sampleData }));
        if (!put.ok) return { error: 'ProofPass could not save the draft. Nothing was sent to the student.' };
        log('prepare-student-update-draft saved');
        return { requestKey, draftStatus: 'saved', note: "Draft saved. A counsellor must review and publish it in Today's Desk." };
      } finally {
        await release(kvs, lk, held);
      }
    }, opts),
    createFollowUpTask: safely('create-follow-up-task', async (payload) => {
      const requestKey = pickRequestKey(payload);
      const config = await loadConfig(kvs);
      const caseKey = caseKeyPattern(config.caseProjectKey);
      if (!caseKey.test(requestKey)) return REFUSED(requestKey, caseKey);
      if (!(await isAgent())) return NOT_AGENT;
      const issue = await jira.getIssue(requestKey).catch(() => null);
      if (!issue?.ok || issue.projectKey !== config.caseProjectKey) return REFUSED(requestKey, caseKey);
      const desk = await deskFor();
      const c = desk.cases.find((x) => x.requestKey === requestKey);
      if (!c) return { requestKey, created: false, reason: 'This case has no ProofPass data yet.' };
      if (c.factsStatus !== 'ok') return { requestKey, created: false, reason: "The case facts are missing or need correcting. A counsellor records them on Today's Desk first." };
      const flagged = c.impacts.filter((i) => i.matched === true);
      if (!flagged.length) return { requestKey, created: false, reason: 'No confirmed rule change flags this case, so there is nothing to follow up.' };
      const wanted = typeof payload?.ruleChange === 'string' ? payload.ruleChange.trim().toLowerCase() : '';
      const picked = wanted ? flagged.filter((i) => i.ruleId.toLowerCase() === wanted || i.ruleTitle.toLowerCase() === wanted) : flagged;
      if (!picked.length) return { requestKey, created: false, reason: 'That rule change does not flag this case.', ruleChanges: flagged.map((i) => i.ruleTitle) };
      if (picked.length > 1) return { requestKey, created: false, needsChoice: true, reason: 'More than one rule change flags this case. Ask the counsellor which one the task is for, then call this action again with that rule change title.', ruleChanges: picked.map((i) => i.ruleTitle) };
      const impact = picked[0];
      const rule = pack.rules.find((r) => r.ruleId === impact.ruleId);
      const { changes } = await loadEngineState({ pack, kvs });
      const change = changes.find((x) => x.ruleId === impact.ruleId);
      if (!rule || !change) return { requestKey, created: false, reason: 'This rule change is no longer confirmed on the official page.' };
      if (payload?.confirm !== true) {
        return { requestKey, needsConfirmation: true, confirmationQuestion: `Create one follow-up task for "${impact.ruleTitle}" on ${requestKey} in the ${config.taskProjectKey} project? No decision is recorded and nothing is sent to the student.`, note: 'Nothing was created. Ask the counsellor this question. Only if they answer yes, call this action again with confirm set to true.' };
      }
      const lk = lockKey(requestKey);
      const held = await acquire(kvs, lk, () => now().toISOString());
      if (!held) return { requestKey, created: false, reason: 'Another change on this case is being saved. Try again in a moment.' };
      try {
        const task = await ensureFollowUpTask({ jira, kvs, now: () => now().toISOString(), record: { tasks: {} }, rule, change, requestKey, sample: c.sampleData, taskProjectKey: config.taskProjectKey, origin: 'agent' });
        if (!task.ok) return { requestKey, created: false, reason: task.error };
        log(`create-follow-up-task ${task.created ? 'created' : 'reused'}`);
        return { requestKey, taskKey: task.taskKey, created: task.created, note: task.created ? 'Follow-up task created. No decision was recorded and nothing was sent to the student.' : 'A follow-up task already exists for this case and rule change; no second task was created.' };
      } finally {
        await release(kvs, lk, held);
      }
    }, opts),
  };

  // First-run guard (P360-54): on a site without the ADV project the case actions answer with one plain sentence
  // instead of an error. Only a clear "does not exist" counts; an unknown answer lets the action run as before.
  const advExists = async () => {
    try {
      return (await jira.projectExists(await projectKeyNow())) !== false;
    } catch {
      return true;
    }
  };
  const withAdv = (fn) => async (payload, context) => ((await advExists()) ? fn(payload, context) : { refused: true, setup: true, reason: caseProjectNotFound(await projectKeyNow()) });
  return {
    ...acts,
    getCaseSnapshot: withAdv(acts.getCaseSnapshot),
    draftStudentUpdate: withAdv(acts.draftStudentUpdate),
    getAffectedCases: withAdv(acts.getAffectedCases),
    explainCaseImpact: withAdv(acts.explainCaseImpact),
    getCaseReceipts: withAdv(acts.getCaseReceipts),
    prepareStudentUpdateDraft: withAdv(acts.prepareStudentUpdateDraft),
    createFollowUpTask: withAdv(acts.createFollowUpTask),
  };
};
