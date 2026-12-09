// Rovo action logic with injected Jira/KVS (P360-19 tests). GET-only; nothing is written.
// - Impact actions are for licensed agents of the ADV service project only (P360-17, fail closed).
// - Case access is checked by reading the issue AS THE CALLING USER: not visible -> refused (R4).
// - Inputs from the LLM are never trusted for authorization; keys are validated.
// - Every output passes the PII guard before it is returned (R4, D-009).
import { caseSnapshot, draftStudentUpdate, findPii, sourcesFromStates, fromSourceState, affectedCasesOutput, explainCaseOutput, caseReceiptsOutput, PACK_PROJECT_KEY } from '../domain/copilot.js';
import { requireAgent } from '../domain/guard.js';
import { ADV_NOT_FOUND } from '../domain/setup.js';
import { buildDesk } from '../domain/desk-model.js';
import { signingKey } from '../resolvers/review-core.js';
import { buildStudentDraft, DRAFT_LABEL } from '../domain/student-update.js';
import { loadEngineState } from '../resolvers/live-check.js';
import { toCaseRecords } from '../resolvers/impact-core.js';

const CASE_KEY = new RegExp(`^${PACK_PROJECT_KEY}-[1-9][0-9]{0,8}$`);
const REFUSED = (requestKey) => ({ refused: true, requestKey: CASE_KEY.test(requestKey ?? '') ? requestKey : null, reason: 'You do not have access to this case, or it does not exist.' });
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
  const deskFor = async () => {
    const { changes, sourceStates } = await loadEngineState({ pack, kvs });
    const cases = toCaseRecords(await jira.searchCases(PACK_PROJECT_KEY));
    return buildDesk({ pack, changes, sourceStates, cases, now: now().toISOString(), receiptKey: await signingKey(kvs) });
  };
  const isAgent = async () => (await requireAgent({ projectKey: PACK_PROJECT_KEY, getMyPermissions: jira.getMyPermissions })).ok;

  const acts = {
    getOfficialSources: safely('get-official-sources', async () => {
      const { sourceStates } = await loadEngineState({ pack, kvs });
      return sourcesFromStates(sourceStates, now());
    }, opts),
    getCaseSnapshot: safely('get-case-snapshot', async (payload) => caseSnapshot({ requestKey: pickRequestKey(payload) }, jira), opts),
    draftStudentUpdate: safely('draft-student-update', async (payload) => {
      // variant english|simple: the deterministic pack draft (same text the counsellor can publish). Never publishes.
      const variant = typeof payload?.variant === 'string' ? payload.variant.trim().toLowerCase() : '';
      if (variant === 'english' || variant === 'simple') {
        const requestKey = pickRequestKey(payload);
        if (!CASE_KEY.test(requestKey)) return REFUSED(requestKey);
        if (!(await isAgent())) return NOT_AGENT;
        const issue = await jira.getIssue(requestKey).catch(() => null);
        if (!issue?.ok || issue.projectKey !== PACK_PROJECT_KEY) return REFUSED(requestKey);
        const desk = await deskFor();
        const c = desk.cases.find((x) => x.requestKey === requestKey);
        if (!c) return { requestKey, found: false, reason: 'This case has no ProofPass data yet.' };
        const d = buildStudentDraft({ pack, c, sources: desk.sources, variant });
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
        { requestKey: pickRequestKey(payload), topic: typeof payload?.topic === 'string' ? payload.topic.trim().toLowerCase() : 'general' },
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
      if (!CASE_KEY.test(requestKey)) return REFUSED(requestKey);
      if (!(await isAgent())) return NOT_AGENT;
      const issue = await jira.getIssue(requestKey).catch(() => null);
      if (!issue?.ok || issue.projectKey !== PACK_PROJECT_KEY) return REFUSED(requestKey);
      return explainCaseOutput(await deskFor(), requestKey);
    }, opts),
    getCaseReceipts: safely('get-case-receipts', async (payload) => {
      const requestKey = pickRequestKey(payload);
      if (!CASE_KEY.test(requestKey)) return REFUSED(requestKey);
      if (!(await isAgent())) return NOT_AGENT;
      const issue = await jira.getIssue(requestKey).catch(() => null);
      if (!issue?.ok || issue.projectKey !== PACK_PROJECT_KEY) return REFUSED(requestKey);
      return caseReceiptsOutput(await deskFor(), requestKey);
    }, opts),
  };

  // First-run guard (P360-54): on a site without the ADV project the case actions answer with one plain sentence
  // instead of an error. Only a clear "does not exist" counts; an unknown answer lets the action run as before.
  const advExists = async () => {
    try {
      return (await jira.projectExists(PACK_PROJECT_KEY)) !== false;
    } catch {
      return true;
    }
  };
  const withAdv = (fn) => async (payload, context) => ((await advExists()) ? fn(payload, context) : { refused: true, setup: true, reason: ADV_NOT_FOUND });
  return {
    ...acts,
    getCaseSnapshot: withAdv(acts.getCaseSnapshot),
    draftStudentUpdate: withAdv(acts.draftStudentUpdate),
    getAffectedCases: withAdv(acts.getAffectedCases),
    explainCaseImpact: withAdv(acts.explainCaseImpact),
    getCaseReceipts: withAdv(acts.getCaseReceipts),
  };
};
