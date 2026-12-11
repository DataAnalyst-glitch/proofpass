// ProofPass Setup (Phase 1, D-049). One per-installation config in Forge storage: the consultancy's business name,
// the Jira project that holds cases and the Jira project that receives follow-up tasks. Business data only: no
// personal data (D-009). No config saved = the defaults below, exactly as before (demo site, production data).
// Pure: the store is injected. This file is the ONLY place the default project keys are written down.
import { screenStudentText } from '../engine/student-updates.js';

export const CONFIG_KEY = 'proofpass-config';
export const DEFAULT_CASE_PROJECT = 'ADV';
export const DEFAULT_TASK_PROJECT = 'PPW';
export const COUNTRIES = Object.freeze([{ id: 'AU-500', label: 'Australia – Student visa 500' }]);
// Student message voice (v2). The app never holds a student's name (D-009), so the greetings are generic.
// 'default' = today's text (no greeting line, no sign-off).
export const GREETINGS = Object.freeze({
  default: { label: 'Standard (no greeting line)', text: null },
  dear: { label: 'Dear student,', text: 'Dear student,' },
  hi: { label: 'Hi there,', text: 'Hi there,' },
  hello: { label: 'Hello,', text: 'Hello,' },
});
export const MAX_SIGN_OFF = 80;
// Deadline alerts (v2): days before the intake month starts. Up to 3 whole numbers, 1-60.
export const DEFAULT_ALERT_DAYS = Object.freeze([14, 7, 3]);
export const DEFAULT_CONFIG = Object.freeze({
  consultancyName: '',
  caseProjectKey: DEFAULT_CASE_PROJECT,
  taskProjectKey: DEFAULT_TASK_PROJECT,
  country: COUNTRIES[0].id,
  signOff: '',
  greetingStyle: 'default',
  alertDays: DEFAULT_ALERT_DAYS,
});

export const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;
// Letters (any language), digits, space and & ' . , - ( ) only: no links, no e-mail, no markup.
const NAME_CHARS = /^[\p{L}\p{M}\p{N} &'.,()-]+$/u;
export const MAX_NAME = 60;

// Same-looking characters are normalised (NFKC: full-width digits become ASCII) and only ASCII digits are accepted, so
// the personal-data screen cannot be sidestepped. A text may not mix Latin with another script (look-alike letters).
const mixedScripts = (t) => /\p{Script=Latin}/u.test(t) && /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t);
const normalise = (t) => String(t).normalize('NFKC');
export const textProblem = (t) => (/\p{N}/u.test(t.replace(/[0-9]/g, '')) ? 'Use ordinary digits 0-9 only.' : mixedScripts(t) ? 'Do not mix Latin letters with letters of another script.' : null);

// Case keys of one project, e.g. ADV-12. Built from a validated project key only.
export const caseKeyPattern = (projectKey) => {
  if (!PROJECT_KEY.test(projectKey)) throw new Error('invalid project key');
  return new RegExp(`^${projectKey}-[1-9][0-9]{0,8}$`);
};

// "14, 7, 3" or [14,7,3] -> sorted descending, unique, 1..60, at most 3. Returns { ok, days } | { ok:false, error }.
export const parseAlertDays = (input) => {
  if (input === undefined || input === null || input === '') return { ok: true, days: [...DEFAULT_ALERT_DAYS] };
  const parts = Array.isArray(input) ? input : String(input).split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { ok: true, days: [...DEFAULT_ALERT_DAYS] };
  const nums = parts.map((p) => (typeof p === 'number' ? p : /^\d{1,3}$/.test(String(p).trim()) ? Number(String(p).trim()) : NaN));
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 60)) return { ok: false, error: 'Deadline alert days must be whole numbers from 1 to 60, for example 14, 7, 3.' };
  const days = [...new Set(nums)].sort((a, b) => b - a);
  if (days.length > 3) return { ok: false, error: 'Use at most 3 deadline alert days.' };
  return { ok: true, days };
};

// One line of plain text for the student sign-off. Markup, links and control characters are refused, not silently kept.
const SIGN_OFF_CHARS = /^[\p{L}\p{M}\p{N} &'.,()!?:;-]+$/u;
export const validateSignOff = (input, { lenient = false } = {}) => {
  if (input === undefined || input === null) return { ok: true, value: '' };
  if (typeof input !== 'string') return { ok: false, error: 'The sign-off must be plain text.' };
  const value = normalise(input).replace(/\s+/g, ' ').trim();
  if (!value) return { ok: true, value: '' };
  if (!lenient && textProblem(value)) return { ok: false, error: `The sign-off: ${textProblem(value)}` };
  if (value.length > MAX_SIGN_OFF) return { ok: false, error: `The sign-off can be at most ${MAX_SIGN_OFF} characters.` };
  if (!SIGN_OFF_CHARS.test(value) || /https?:|www\./i.test(value)) return { ok: false, error: "The sign-off may only contain letters, numbers, spaces and . , ! ? : ; & ' ( ) - (no links, no markup)." };
  if (screenStudentText(`${value}`).length) return { ok: false, error: 'The sign-off looks like personal data (a phone number or an id). Use a team or business name.' };
  return { ok: true, value };
};

// Returns { ok: true, config } or { ok: false, error }. Unknown fields are dropped. Missing v2 fields = today's behaviour.
// lenient: used when LOADING an already saved config, so a v1 value that the stricter v2 text rules would refuse is kept.
export const validateConfig = (input, { lenient = false } = {}) => {
  const raw = input && typeof input === 'object' ? input : {};
  const name = typeof raw.consultancyName === 'string' ? normalise(raw.consultancyName).replace(/\s+/g, ' ').trim() : '';
  const caseProjectKey = typeof raw.caseProjectKey === 'string' ? raw.caseProjectKey.trim().toUpperCase() : '';
  const taskProjectKey = typeof raw.taskProjectKey === 'string' ? raw.taskProjectKey.trim().toUpperCase() : '';
  const country = typeof raw.country === 'string' ? raw.country : '';
  if (name.length < 2 || name.length > MAX_NAME) return { ok: false, error: `Enter the consultancy name (2 to ${MAX_NAME} characters).` };
  if (!lenient && textProblem(name)) return { ok: false, error: `The consultancy name: ${textProblem(name)}` };
  if (!NAME_CHARS.test(name)) return { ok: false, error: "The consultancy name may only contain letters, numbers, spaces and & ' . , - ( )." };
  // The name appears in student updates, so it must pass the same personal-data screen as the update text.
  if (screenStudentText(`From ${name}`).length) return { ok: false, error: 'The consultancy name looks like personal data (a phone number or an id). Use the business name only.' };
  if (!PROJECT_KEY.test(caseProjectKey)) return { ok: false, error: 'Choose the project that holds your cases.' };
  if (!PROJECT_KEY.test(taskProjectKey)) return { ok: false, error: 'Choose the project for follow-up tasks.' };
  if (!COUNTRIES.some((c) => c.id === country)) return { ok: false, error: 'Choose a country pack from the list.' };
  const signOff = validateSignOff(raw.signOff, { lenient });
  if (!signOff.ok) return signOff;
  const greetingStyle = raw.greetingStyle === undefined || raw.greetingStyle === null || raw.greetingStyle === '' ? 'default' : raw.greetingStyle;
  if (typeof greetingStyle !== 'string' || !Object.hasOwn(GREETINGS, greetingStyle)) return { ok: false, error: 'Choose a greeting from the list.' };
  const alerts = parseAlertDays(raw.alertDays);
  if (!alerts.ok) return alerts;
  return { ok: true, config: { consultancyName: name, caseProjectKey, taskProjectKey, country, signOff: signOff.value, greetingStyle, alertDays: alerts.days } };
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
  const v = validateConfig(stored, { lenient: true });
  if (!v.ok) return { ...DEFAULT_CONFIG, saved: false };
  return { ...v.config, saved: true };
};

export const saveConfig = async (kvs, config) => {
  await kvs.set(CONFIG_KEY, { consultancyName: config.consultancyName, caseProjectKey: config.caseProjectKey, taskProjectKey: config.taskProjectKey, country: config.country, signOff: config.signOff ?? '', greetingStyle: config.greetingStyle ?? 'default', alertDays: config.alertDays ?? [...DEFAULT_ALERT_DAYS] });
};
