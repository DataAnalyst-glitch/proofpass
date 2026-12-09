// First-run guard (P360-54). Pure: the project lookup is injected. Project keys are fixed (not configurable):
// ADV = the service project ProofPass reads cases from, PPW = where a Confirm creates the follow-up task.
// An unknown answer (lookup error) never blocks: only a clear "does not exist" does.
import { PACK_PROJECT_KEY } from './copilot.js';
import { FOLLOW_UP_PROJECT } from './receipts.js';

export const SETUP_STEPS = Object.freeze([
  `Create a Jira Service Management project with the key ${PACK_PROJECT_KEY} and raise a few requests in it.`,
  `Create a Jira project with the key ${FOLLOW_UP_PROJECT}. Confirming a rule change creates its follow-up task there.`,
  `Open Today's Desk from the ${PACK_PROJECT_KEY} project (Queues, then Apps).`,
  'The ProofPass judge guide explains each step. The prepared demo site already has both projects.',
]);

export const ADV_NOT_FOUND = `The demo project ${PACK_PROJECT_KEY} is not found on this site. ProofPass counsellor actions work on a service project with the key ${PACK_PROJECT_KEY}. See the ProofPass judge guide to prepare a site.`;

const exists = async (projectExists, key) => {
  try {
    return (await projectExists(key)) !== false;
  } catch {
    return true;
  }
};

// Returns null when nothing is missing, else { blocking, missing[], title, message, steps[] }.
export const checkSetup = async ({ projectKey, projectExists }) => {
  if (projectKey !== PACK_PROJECT_KEY) {
    const advExists = await exists(projectExists, PACK_PROJECT_KEY);
    return {
      blocking: true,
      missing: advExists ? [] : [PACK_PROJECT_KEY],
      title: advExists ? `Open Today's Desk from the ${PACK_PROJECT_KEY} project` : `ProofPass needs the demo project ${PACK_PROJECT_KEY}`,
      message: advExists
        ? `ProofPass is prepared for the service project with the key ${PACK_PROJECT_KEY}. You opened it from ${projectKey ?? 'another project'}.`
        : `This site has no Jira Service Management project with the key ${PACK_PROJECT_KEY}, which ProofPass is prepared for.`,
      steps: SETUP_STEPS,
    };
  }
  if (!(await exists(projectExists, FOLLOW_UP_PROJECT))) {
    return {
      blocking: false,
      missing: [FOLLOW_UP_PROJECT],
      title: `Follow-up tasks need the project ${FOLLOW_UP_PROJECT}`,
      message: `This site has no Jira project with the key ${FOLLOW_UP_PROJECT}. You can review cases, but confirming a rule change cannot create its follow-up task until the project exists.`,
      steps: SETUP_STEPS,
    };
  }
  return null;
};
