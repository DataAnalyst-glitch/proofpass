// Rovo action handlers for ProofPass Copilot (PHASE 0, GET-only).
// Facts come from deterministic code; the agent only explains (harness: docs/18).
// - Case access is checked by reading the issue AS THE CALLING USER (asUser):
//   if the caller cannot view it, Jira returns 404/403 and the action refuses (R4).
// - Inputs from the LLM are never trusted for authorization; keys are validated.
// - Every output passes the PII guard before it is returned (R4, D-009).
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { SOURCES } from '../domain/sources.js';
import { officialSourcesOutput, caseSnapshot, draftStudentUpdate, findPii } from '../domain/copilot.js';

const jiraAsUser = {
  getIssue: async (key) => {
    const res = await api
      .asUser()
      .requestJira(route`/rest/api/3/issue/${key}?fields=status,project,summary`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false, status: res.status };
    const j = await res.json();
    return { ok: true, status: j?.fields?.status?.name, projectKey: j?.fields?.project?.key, summary: j?.fields?.summary };
  },
};

const readSourceRecords = async () => {
  const records = [];
  for (const s of SOURCES) {
    const r = await kvs.get(`source:${s.sourceId}`);
    if (r) records.push(r);
  }
  return records;
};

const pickRequestKey = (payload) => {
  const fromInput = typeof payload?.requestKey === 'string' ? payload.requestKey : null;
  const fromContext = typeof payload?.context?.jira?.issueKey === 'string' ? payload.context.jira.issueKey : null;
  const raw = fromInput ?? fromContext ?? '';
  return raw.trim().toUpperCase();
};

const guard = (name, output) => {
  const pii = findPii(output);
  if (pii.length > 0) {
    console.error(`${name}: output blocked by PII guard`, pii.length);
    return { error: 'Output blocked by ProofPass privacy guard.' };
  }
  return output;
};

const safely = (name, fn) => async (payload, context) => {
  try {
    const out = await fn(payload, context);
    console.log(`${name}: ${out?.refused ? 'refused' : out?.error ? 'error' : 'ok'}`);
    return guard(name, out);
  } catch (error) {
    console.error(`${name} failed:`, error instanceof Error ? error.message : 'Unknown error');
    return { error: 'ProofPass could not complete this request. No data was changed.' };
  }
};

export const getOfficialSources = safely('get-official-sources', async () =>
  officialSourcesOutput(await readSourceRecords(), new Date()),
);

export const getCaseSnapshot = safely('get-case-snapshot', async (payload) =>
  caseSnapshot({ requestKey: pickRequestKey(payload) }, jiraAsUser),
);

export const draftStudentUpdateAction = safely('draft-student-update', async (payload) =>
  draftStudentUpdate(
    { requestKey: pickRequestKey(payload), topic: typeof payload?.topic === 'string' ? payload.topic.trim().toLowerCase() : 'general' },
    jiraAsUser,
    await readSourceRecords(),
    new Date(),
  ),
);
