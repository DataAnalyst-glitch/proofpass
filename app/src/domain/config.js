// ProofPass Setup (Phase 1, D-049). One per-installation config in Forge storage: the consultancy's business name,
// the Jira project that holds cases and the Jira project that receives follow-up tasks. Business data only: no
// personal data (D-009). No config saved = the defaults below, exactly as before (demo site, production data).
// Pure: the store is injected. This file is the ONLY place the default project keys are written down.
import { screenStudentText } from '../engine/student-updates.js';

export const CONFIG_KEY = 'proofpass-config';
export const DEFAULT_CASE_PROJECT = 'ADV';
export const DEFAULT_TASK_PROJECT = 'PPW';
export const COUNTRIES = Object.freeze([{ id: 'AU-500', label: 'Australia – Student visa 500' }]);
export const DEFAULT_CONFIG = Object.freeze({
  consultancyName: '',
  caseProjectKey: DEFAULT_CASE_PROJECT,
  taskProjectKey: DEFAULT_TASK_PROJECT,
  country: COUNTRIES[0].id,
});

export const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;
// Letters (any language), digits, space and & ' . , - ( ) only: no links, no e-mail, no markup.
const NAME_CHARS = /^[\p{L}\p{N} &'.,()-]+$/u;
export const MAX_NAME = 60;

// Case keys of one project, e.g. ADV-12. Built from a validated project key only.
export const caseKeyPattern = (projectKey) => {
  if (!PROJECT_KEY.test(projectKey)) throw new Error('invalid project key');
  return new RegExp(`^${projectKey}-[1-9][0-9]{0,8}$`);
};

// Returns { ok: true, config } or { ok: false, error }. Unknown fields are dropped.
export const validateConfig = (input) => {
  const raw = input && typeof input === 'object' ? input : {};
  const name = typeof raw.consultancyName === 'string' ? raw.consultancyName.replace(/\s+/g, ' ').trim() : '';
  const caseProjectKey = typeof raw.caseProjectKey === 'string' ? raw.caseProjectKey.trim().toUpperCase() : '';
  const taskProjectKey = typeof raw.taskProjectKey === 'string' ? raw.taskProjectKey.trim().toUpperCase() : '';
  const country = typeof raw.country === 'string' ? raw.country : '';
  if (name.length < 2 || name.length > MAX_NAME) return { ok: false, error: `Enter the consultancy name (2 to ${MAX_NAME} characters).` };
  if (!NAME_CHARS.test(name)) return { ok: false, error: "The consultancy name may only contain letters, numbers, spaces and & ' . , - ( )." };
  // The name appears in student updates, so it must pass the same personal-data screen as the update text.
  if (screenStudentText(`From ${name}`).length) return { ok: false, error: 'The consultancy name looks like personal data (a phone number or an id). Use the business name only.' };
  if (!PROJECT_KEY.test(caseProjectKey)) return { ok: false, error: 'Choose the project that holds your cases.' };
  if (!PROJECT_KEY.test(taskProjectKey)) return { ok: false, error: 'Choose the project for follow-up tasks.' };
  if (!COUNTRIES.some((c) => c.id === country)) return { ok: false, error: 'Choose a country pack from the list.' };
  return { ok: true, config: { consultancyName: name, caseProjectKey, taskProjectKey, country } };
};

// Stored value -> usable config. Anything invalid falls back field-by-field to the defaults (never throws).
export const loadConfig = async (kvs) => {
  let stored = null;
  try {
    stored = (await kvs.get(CONFIG_KEY)) ?? null;
  } catch {
    stored = null;
  }
  if (!stored || typeof stored !== 'object') return { ...DEFAULT_CONFIG, saved: false };
  const v = validateConfig(stored);
  if (!v.ok) return { ...DEFAULT_CONFIG, saved: false };
  return { ...v.config, saved: true };
};

export const saveConfig = async (kvs, config) => {
  await kvs.set(CONFIG_KEY, { consultancyName: config.consultancyName, caseProjectKey: config.caseProjectKey, taskProjectKey: config.taskProjectKey, country: config.country });
};
