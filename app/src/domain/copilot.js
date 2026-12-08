// ProofPass Copilot action logic (PHASE 0). "Code decides, AI explains."
// Pure functions + injected "as the calling user" Jira reader. Outputs are small,
// structured JSON: no raw page text, no comments, no names/emails/accountIds (R4, R5, D-009).
import { SOURCES } from './sources.js';

export const PACK = 'AU-500';
export const PACK_PROJECT_KEY = 'ADV';
export const STALE_AFTER_DAYS = 7;
export const DRAFT_LABEL = 'Draft — needs counsellor approval';
export const SOURCE_LABEL = 'OFFICIAL SOURCE – live check';
export const TOPICS = Object.freeze(['source-update', 'document-checklist', 'next-steps', 'general']);

const CASE_KEY = new RegExp(`^${PACK_PROJECT_KEY}-[1-9][0-9]{0,8}$`);
const REFUSAL_REASON = 'You do not have access to this case, or it does not exist.';
const DAY_MS = 24 * 60 * 60 * 1000;

const refuse = (requestKey) => ({
  refused: true,
  requestKey: typeof requestKey === 'string' && requestKey.length <= 20 ? requestKey : null,
  reason: REFUSAL_REASON,
});

// Why a source is stale (R7). The agent must state this reason exactly; it must not infer one.
// 'never_checked' | 'http_error' | 'older_than_7_days' | null (fresh)
export const staleReason = (record, now = new Date()) => {
  if (!record || typeof record.fetchedAt !== 'string' || Number.isNaN(Date.parse(record.fetchedAt))) return 'never_checked';
  if (record.httpStatus !== 200) return 'http_error';
  if (now.getTime() - Date.parse(record.fetchedAt) > STALE_AFTER_DAYS * DAY_MS) return 'older_than_7_days';
  return null;
};

export const isStale = (record, now = new Date()) => staleReason(record, now) !== null;

const lastCheckedAt = (record) =>
  record && typeof record.fetchedAt === 'string' && !Number.isNaN(Date.parse(record.fetchedAt)) ? record.fetchedAt : null;

const byId = (records) => new Map((Array.isArray(records) ? records : []).map((r) => [r?.sourceId, r]));

const citation = (source, record, now) => ({
  sourceId: source.sourceId,
  url: source.url,
  fetchedAt: record?.fetchedAt ?? null,
  hashShort: record?.sha256 ? String(record.sha256).slice(0, 12) : null,
  stale: isStale(record, now),
});

export const officialSourcesOutput = (records, now = new Date()) => {
  const map = byId(records);
  return {
    pack: PACK,
    staleAfterDays: STALE_AFTER_DAYS,
    sources: SOURCES.map((s) => {
      const r = map.get(s.sourceId);
      return {
        sourceId: s.sourceId,
        title: s.title,
        url: s.url,
        httpStatus: Number.isInteger(r?.httpStatus) ? r.httpStatus : null,
        fetchedAt: r?.fetchedAt ?? null,
        hashShort: r?.sha256 ? String(r.sha256).slice(0, 12) : null,
        lastCheckedAt: lastCheckedAt(r),
        stale: isStale(r, now),
        staleReason: staleReason(r, now),
        label: SOURCE_LABEL,
      };
    }),
  };
};

// jira.getIssue(key) must run AS THE CALLING USER and resolve to
// { ok: true, status, projectKey, summary } or { ok: false, status }.
const checkCase = async (requestKey, jira) => {
  if (typeof requestKey !== 'string' || !CASE_KEY.test(requestKey)) return null;
  try {
    const issue = await jira.getIssue(requestKey);
    if (!issue?.ok || issue.projectKey !== PACK_PROJECT_KEY) return null;
    return issue;
  } catch {
    return null;
  }
};

export const caseSnapshot = async ({ requestKey }, jira) => {
  const issue = await checkCase(requestKey, jira);
  if (!issue) return refuse(requestKey);
  return {
    requestKey,
    status: String(issue.status ?? 'Unknown'),
    pack: PACK,
    labels: String(issue.summary ?? '').startsWith('SAMPLE DATA') ? ['SAMPLE DATA'] : [],
    checklistState: 'Phase 1 – not yet available',
  };
};

const DISCLAIMER =
  'This message is general information, not legal or immigration advice. For advice about your situation, ' +
  'please speak with a registered migration agent or check the official Department of Home Affairs website.';

const TEMPLATES = {
  'source-update': (key, srcLines) =>
    `Hello, this is an update about your case ${key}. Your counsellor has checked these official Department of Home Affairs pages for the Student visa (subclass 500):\n${srcLines}\nYour counsellor will review whether anything on these pages affects your case and will contact you about any next step.`,
  'document-checklist': (key) =>
    `Hello, your counsellor is preparing the document checklist for your case ${key}. It will appear in your portal once your counsellor has reviewed it. Please do not upload any documents here.`,
  'next-steps': (key) =>
    `Hello, your counsellor will confirm the next step for your case ${key} after reviewing it. Please do not lodge or change anything based on this message alone.`,
  general: (key) => `Hello, your counsellor is reviewing your case ${key} and will update you here.`,
};

export const draftStudentUpdate = async ({ requestKey, topic }, jira, records, now = new Date()) => {
  const issue = await checkCase(requestKey, jira);
  if (!issue) return refuse(requestKey);
  const safeTopic = TOPICS.includes(topic) ? topic : 'general';
  const map = byId(records);
  const citations = SOURCES.filter((s) => map.has(s.sourceId)).map((s) => citation(s, map.get(s.sourceId), now));
  const srcLines = SOURCES.map((s) => {
    const r = map.get(s.sourceId);
    return `- ${s.title}: ${s.url} (last checked ${r?.fetchedAt ?? 'not yet'})`;
  }).join('\n');
  const anyStale = SOURCES.some((s) => isStale(map.get(s.sourceId), now));
  const staleNote = anyStale
    ? '\nNote: some official source checks are more than 7 days old or failed, so this information may be out of date.'
    : '';
  const labelNote = String(issue.summary ?? '').startsWith('SAMPLE DATA') ? 'SAMPLE DATA. ' : '';
  return {
    requestKey,
    topic: safeTopic,
    label: DRAFT_LABEL,
    draftText: `${labelNote}${TEMPLATES[safeTopic](requestKey, srcLines)}${staleNote}\n${DISCLAIMER}`,
    citations,
  };
};

// ---------- PII guard (used by tests and by the action wrapper before returning) ----------
const PII_KEYS = new Set(['email', 'emailaddress', 'displayname', 'name', 'accountid', 'reporter', 'assignee', 'summary', 'phone']);
const PII_VALUE = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, // email
  /\bqm:[0-9a-f-]{8,}/i, // JSM customer account id
  /\b\d{6}:[0-9a-f-]{20,}\b/i, // Atlassian account id
  /\b[0-9a-f]{24}\b/i, // legacy 24-hex account id
];

export const findPii = (value, path = '$') => {
  const hits = [];
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (PII_KEYS.has(k.toLowerCase())) hits.push(`${path}.${k}`);
      hits.push(...findPii(v, `${path}.${k}`));
    }
  } else if (typeof value === 'string' && PII_VALUE.some((re) => re.test(value))) {
    hits.push(path);
  }
  return hits;
};
