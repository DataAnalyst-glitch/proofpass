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
  // Echo the key only if it is a valid case key: never hand LLM-supplied text back to the LLM (R5).
  requestKey: typeof requestKey === 'string' && CASE_KEY.test(requestKey) ? requestKey : null,
  reason: REFUSAL_REASON,
});

// Why a source is stale (R7). The agent must state this reason exactly; it must not infer one.
// 'never_checked' | 'fetch_failed' | 'http_error' | 'check_failed' | 'older_than_7_days' | null (fresh)
// A check only counts as fresh if it returned HTTP 200 AND produced a content hash AND recorded no error
// (a 200 challenge/blocked page or an empty page is check_failed, never fresh: docs/09 invariant 7).
export const STALE_REASONS = Object.freeze(['never_checked', 'fetch_failed', 'http_error', 'check_failed', 'older_than_7_days']);
export const staleReason = (record, now = new Date()) => {
  if (!record || typeof record.fetchedAt !== 'string' || Number.isNaN(Date.parse(record.fetchedAt))) return 'never_checked';
  if (!Number.isInteger(record.httpStatus)) return 'fetch_failed';
  if (record.httpStatus !== 200) return 'http_error';
  if (record.error || typeof record.sha256 !== 'string' || record.sha256.length === 0) return 'check_failed';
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
  lastCheckedAt: lastCheckedAt(record),
  hashShort: record?.sha256 ? String(record.sha256).slice(0, 12) : null,
  stale: isStale(record, now),
  staleReason: staleReason(record, now),
});

const REASON_TEXT = {
  never_checked: 'has not been checked yet',
  fetch_failed: 'could not be reached at the last check',
  http_error: 'returned an error at the last check',
  check_failed: 'could not be read at the last check',
  older_than_7_days: 'was last checked more than 7 days ago',
};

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
    `Hello, this is an update about your case ${key}. Your counsellor tracks these official Department of Home Affairs pages for the Student visa (subclass 500):\n${srcLines}\nYour counsellor will review whether anything on these pages affects your case and will contact you about any next step.`,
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
  const citations = SOURCES.map((s) => citation(s, map.get(s.sourceId), now));
  const srcLines = citations
    .map((c, i) => `- ${SOURCES[i].title}: ${c.url} (${c.lastCheckedAt ? `last checked ${c.lastCheckedAt}` : 'not checked yet'})`)
    .join('\n');
  const staleLines = citations.filter((c) => c.staleReason).map((c) => `${c.sourceId} ${REASON_TEXT[c.staleReason]}`);
  const staleNote = staleLines.length ? `\nNote: ${staleLines.join('; ')}, so this information may be out of date.` : '';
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
const PII_KEYS = new Set(['email', 'emailaddress', 'displayname', 'name', 'firstname', 'lastname', 'fullname', 'accountid',
  'reporter', 'assignee', 'summary', 'phone', 'mobile', 'address', 'dob', 'dateofbirth', 'passport', 'passportnumber']);
const PII_VALUE = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, // email
  /\bqm:[0-9a-f-]{8,}/i, // JSM customer account id
  /\b\d{6}:[0-9a-f-]{20,}\b/i, // Atlassian account id
  /\b[0-9a-f]{24}\b/i, // legacy 24-hex account id
  /\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}/, // international phone number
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
