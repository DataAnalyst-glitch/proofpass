// Rovo action handlers for ProofPass Copilot (six read-only GET actions and two confirm-first CREATE actions, D-058). Facts come from deterministic code;
// the agent only explains (harness: docs/18). Logic lives in action-core.js (injected, unit-tested).
import api, { route } from '@forge/api';
import { makeActions } from './action-core.js';
import { jiraAsUser as deskJira, kvs } from '../resolvers/desk.js';
import { getPack, DEFAULT_PACK_ID } from '../packs/index.js';

const jira = {
  ...deskJira,
  getIssue: async (key) => {
    const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=status,project,summary`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false, status: res.status };
    const j = await res.json();
    return { ok: true, status: j?.fields?.status?.name, projectKey: j?.fields?.project?.key, summary: j?.fields?.summary };
  },
};

const actions = makeActions({ pack: getPack(DEFAULT_PACK_ID), kvs, jira, now: () => new Date(), log: (...a) => console.log(...a), logError: (...a) => console.error(...a) });

export const getOfficialSources = actions.getOfficialSources;
export const getCaseSnapshot = actions.getCaseSnapshot;
export const draftStudentUpdateAction = actions.draftStudentUpdate;
export const getAffectedCases = actions.getAffectedCases;
export const explainCaseImpact = actions.explainCaseImpact;
export const getCaseReceipts = actions.getCaseReceipts;
export const prepareStudentUpdateDraft = actions.prepareStudentUpdateDraft;
export const createFollowUpTask = actions.createFollowUpTask;
