// First-run guard + ProofPass Setup (P360-54, Phase 1). Pure: the project lookup is injected. The project keys come
// from the saved config (domain/config.js; defaults ADV / PPW when nothing is saved).
// An unknown answer (lookup error) never blocks: only a clear "does not exist" does.

export const setupSteps = (config) => [
  `Create a Jira Service Management project for your cases (this site expects the key ${config.caseProjectKey}) and raise a few requests in it.`,
  `Create a Jira project for follow-up tasks (this site expects the key ${config.taskProjectKey}). Confirming a rule change creates its follow-up task there.`,
  `A Jira admin opens Today's Desk and saves ProofPass Setup with the project names. Then open Today's Desk from the ${config.caseProjectKey} project (Queues, then Apps).`,
  'The ProofPass judge guide explains each step. The prepared demo site already has both projects.',
];

export const caseProjectNotFound = (key) => `The case project ${key} is not found on this site. ProofPass counsellor actions work on the service project saved in ProofPass Setup (currently ${key}). A Jira admin can change it in Today's Desk.`;

const exists = async (projectExists, key) => {
  try {
    return (await projectExists(key)) !== false;
  } catch {
    return true;
  }
};

// Returns null when nothing is missing, else { blocking, missing[], title, message, steps[] }.
export const checkSetup = async ({ projectKey, config, projectExists }) => {
  const { caseProjectKey, taskProjectKey } = config;
  if (projectKey !== caseProjectKey) {
    const caseExists = await exists(projectExists, caseProjectKey);
    return {
      blocking: true,
      missing: caseExists ? [] : [caseProjectKey],
      title: caseExists ? `Open Today's Desk from the ${caseProjectKey} project` : `ProofPass needs the case project ${caseProjectKey}`,
      message: caseExists
        ? `ProofPass is set up for the service project with the key ${caseProjectKey}. You opened it from ${projectKey ?? 'another project'}.`
        : `This site has no Jira Service Management project with the key ${caseProjectKey}, which ProofPass is set up for.`,
      steps: setupSteps(config),
    };
  }
  if (!(await exists(projectExists, taskProjectKey))) {
    return {
      blocking: false,
      missing: [taskProjectKey],
      title: `Follow-up tasks need the project ${taskProjectKey}`,
      message: `This site has no Jira project with the key ${taskProjectKey}. You can review cases, but confirming a rule change cannot create its follow-up task until the project exists.`,
      steps: setupSteps(config),
    };
  }
  return null;
};

// ---------- Setup checklist (Phase 2) ----------
// Plain, honest states computed on the server. A check that cannot be made says "unknown"; the Rovo item is
// "manual" because ProofPass cannot see the site's plan or the Rovo agent list. Never a ticked box we did not verify.
// exists: true | false | null (null = the lookup failed, so it is not known).
export const ROVO_HINT = 'Open Rovo Chat in Atlassian and choose the agent named ProofPass Copilot, then ask for example "Which cases need review today?". Rovo needs a plan that includes it. ProofPass cannot check this for you.';
export const SAMPLE_PORTAL_NOTE = 'Sample cases are plain Jira requests without a portal request type, so the student panel cannot be tried on them. To see what a student sees, raise a request on the customer portal in your own case project and publish an update to it.';

const projectItem = (id, label, key, exists) => ({
  id,
  label,
  state: exists === true ? 'done' : exists === false ? 'todo' : 'unknown',
  detail: exists === true ? `The project ${key} exists.` : exists === false ? `No project with the key ${key} was found. Create it, or save a different project in ProofPass Setup.` : `ProofPass could not check the project ${key} right now.`,
});

export const buildSetupChecklist = ({ config, caseProjectExists, taskProjectExists, realCases, sampleCases }) => [
  {
    id: 'setup-saved',
    label: 'ProofPass Setup saved',
    state: config.saved ? 'done' : 'todo',
    detail: config.saved ? `Saved for ${config.consultancyName}.` : `Not saved yet, so ProofPass is using the default project names ${config.caseProjectKey} and ${config.taskProjectKey}. A Jira admin can save your own.`,
  },
  projectItem('case-project', 'Case project exists', config.caseProjectKey, caseProjectExists),
  projectItem('task-project', 'Follow-up task project exists', config.taskProjectKey, taskProjectExists),
  {
    id: 'cases',
    label: 'Cases to work on',
    state: realCases > 0 ? 'done' : sampleCases > 0 ? 'sample' : 'todo',
    detail: realCases > 0 ? `${realCases} case${realCases === 1 ? '' : 's'} on the Desk.` : sampleCases > 0 ? `Only SAMPLE DATA cases so far (${sampleCases}). ${SAMPLE_PORTAL_NOTE}` : 'No cases yet. Load three SAMPLE DATA cases to try ProofPass, or raise a request in your case project.',
  },
  { id: 'rovo', label: 'Rovo agent: ProofPass Copilot', state: 'manual', detail: ROVO_HINT },
];
