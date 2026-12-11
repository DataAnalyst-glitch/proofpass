// ProofPass Copilot action logic (PHASE 0). "Code decides, AI explains."
// Pure functions + injected "as the calling user" Jira reader. Outputs are small,
// structured JSON: no raw page text, no comments, no names/emails/accountIds (R4, R5, D-009).
import { SOURCES } from './sources.js';
import { BUILD_TIME_BASIS, buildTimeText } from './build-time.js';
import { statusSentence } from './status-sentence.js';
import { DEFAULT_CASE_PROJECT, caseKeyPattern } from './config.js';
import { handVerifiedView, handVerifiedOutput, handVerifiedSentence } from './hand-verify.js';

export const PACK = 'AU-500';
export const PACK_PROJECT_KEY = DEFAULT_CASE_PROJECT; // default only; code paths take the configured key (config.js)
export const STALE_AFTER_DAYS = 7;
export const DRAFT_LABEL = 'Draft — needs counsellor approval';
export const SOURCE_LABEL = 'OFFICIAL SOURCE – live check';
export const TOPICS = Object.freeze(['source-update', 'document-checklist', 'next-steps', 'general']);

const DEFAULT_CASE_KEY = caseKeyPattern(DEFAULT_CASE_PROJECT);
const REFUSAL_REASON = 'You do not have access to this case, or it does not exist.';
const DAY_MS = 24 * 60 * 60 * 1000;

const refuse = (requestKey, caseKey = DEFAULT_CASE_KEY) => ({
  refused: true,
  // Echo the key only if it is a valid case key: never hand LLM-supplied text back to the LLM (R5).
  requestKey: typeof requestKey === 'string' && caseKey.test(requestKey) ? requestKey : null,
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
  hashShort: record?.sha256 && record.hashKnown !== false ? String(record.sha256).slice(0, 12) : null,
  stale: isStale(record, now),
  staleReason: staleReason(record, now),
});

const REASON_TEXT = {
  never_checked: 'has not been checked yet',
  fetch_failed: 'could not be reached at the last check',
  http_error: 'returned an error at the last check',
  check_failed: 'could not be read at the last check',
  older_than_7_days: 'was last confirmed more than 7 days ago and needs a new live check',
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
        hashShort: r?.sha256 && r.hashKnown !== false ? String(r.sha256).slice(0, 12) : null,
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
const checkCase = async (requestKey, jira, projectKey) => {
  if (typeof requestKey !== 'string' || !caseKeyPattern(projectKey).test(requestKey)) return null;
  try {
    const issue = await jira.getIssue(requestKey);
    if (!issue?.ok || issue.projectKey !== projectKey) return null;
    return issue;
  } catch {
    return null;
  }
};

export const caseSnapshot = async ({ requestKey, projectKey = DEFAULT_CASE_PROJECT }, jira) => {
  const issue = await checkCase(requestKey, jira, projectKey);
  if (!issue) return refuse(requestKey, caseKeyPattern(projectKey));
  return {
    requestKey,
    status: String(issue.status ?? 'Unknown'),
    pack: PACK,
    labels: String(issue.summary ?? '').startsWith('SAMPLE DATA') ? ['SAMPLE DATA'] : [],
    checklistState: "See the Checklist tab of this case in Today's Desk",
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

export const draftStudentUpdate = async ({ requestKey, topic, projectKey = DEFAULT_CASE_PROJECT }, jira, records, now = new Date()) => {
  const issue = await checkCase(requestKey, jira, projectKey);
  if (!issue) return refuse(requestKey, caseKeyPattern(projectKey));
  const safeTopic = TOPICS.includes(topic) ? topic : 'general';
  const map = byId(records);
  const citations = SOURCES.map((s) => citation(s, map.get(s.sourceId), now));
  const srcLines = citations
    .map((c, i) => `- ${SOURCES[i].title}: ${c.url} (${c.lastCheckedAt && !['fetch_failed', 'http_error', 'check_failed'].includes(c.staleReason) ? `last confirmed ${c.lastCheckedAt}` : 'not confirmed yet'})`)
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

// ---------- Phase 1 Part 2: D-019 source state + impact explanations (P360-20, P360-29) ----------
// A D-019 source state -> the record shape used above. The LAST CONFIRMED result is what counts;
// a failed latest attempt is reported separately (liveCheckFailed + reason), never hidden.
export const fromSourceState = (st) => {
  if (!st) return null;
  const failed = Boolean(st.lastAttempt && !st.lastAttempt.ok);
  const extra = {
    lastConfirmedAt: st.lastConfirmedAt ?? null,
    lastAttemptAt: st.lastAttemptAt ?? null,
    liveCheckFailed: failed,
    liveCheckFailure: failed ? st.lastAttempt.reason : null,
    // For the honest agent output (sourcesFromStates): what the latest live check did, and how the last confirmation came about.
    latestAttempt: st.lastAttempt ? { ok: Boolean(st.lastAttempt.ok), httpStatus: st.lastAttempt.httpStatus ?? null, blocked: Boolean(st.lastAttempt.blocked), reason: st.lastAttempt.reason ?? null } : null,
    derivedFromChanges: Boolean(st.derivedFromChanges),
    buildTimeCapturedAt: st.buildTimeCapturedAt ?? null,
  };
  if (st.lastConfirmedAt) return { sourceId: st.sourceId, fetchedAt: st.lastConfirmedAt, httpStatus: 200, sha256: st.lastConfirmedSha256 ?? 'confirmed', error: null, ...extra, hashKnown: Boolean(st.lastConfirmedSha256) };
  if (st.lastAttemptAt) return { sourceId: st.sourceId, fetchedAt: st.lastAttemptAt, httpStatus: st.lastAttempt?.httpStatus ?? null, sha256: null, error: st.lastAttempt?.reason ?? 'failed', ...extra };
  return null;
};

// Honest per-source output (D-019, S1 analysis): the latest live check and the last confirmed result are reported
// SEPARATELY. There is no top-level httpStatus/fetchedAt, so a blocked source can never read as "live check 200".
// lastConfirmed.basis: 'live check' (the app read the page) or 'earlier impact check' (migrated from an earlier
// rule-change confirmation; no content hash was kept).
export const SOURCE_LABELS = Object.freeze({
  live: SOURCE_LABEL,
  blocked: 'OFFICIAL SOURCE – last confirmed result (latest live check blocked)',
  failed: 'OFFICIAL SOURCE – last confirmed result (latest live check failed)',
  earlier: 'OFFICIAL SOURCE – last confirmed result (earlier impact check)',
  buildTime: 'OFFICIAL SOURCE – build-time capture (live check blocked by the site)',
  none: 'OFFICIAL SOURCE – not confirmed yet',
});
// handRecords (optional): { pack, records } = the stored counsellor hand checks. Reported in their OWN field.
export const sourcesFromStates = (sourceStates, now = new Date(), handRecords = null) => {
  const records = Object.values(sourceStates ?? {}).map(fromSourceState).filter(Boolean);
  const out = officialSourcesOutput(records, now);
  const byIdMap = byId(records);
  out.sources = out.sources.map((s) => {
    const r = byIdMap.get(s.sourceId);
    const la = r?.latestAttempt ?? null;
    const failed = Boolean(r?.liveCheckFailed);
    const latestLiveCheck = !r || !r.lastAttemptAt
      ? { status: 'not_run', httpStatus: null, at: null, reason: null }
      : la?.ok
        ? { status: 'ok', httpStatus: la.httpStatus ?? null, at: r.lastAttemptAt, reason: null }
        : { status: la?.blocked ? 'blocked' : 'failed', httpStatus: la?.httpStatus ?? null, at: r.lastAttemptAt, reason: la?.reason ?? r.liveCheckFailure ?? null };
    const lastConfirmed = r?.lastConfirmedAt
      ? { at: r.lastConfirmedAt, basis: r.derivedFromChanges ? 'earlier impact check' : 'live check', hasContentHash: r.hashKnown === true, hashShort: s.hashShort }
      : null;
    const bt = r?.buildTimeCapturedAt ?? null;
    const label = failed && !lastConfirmed && bt ? SOURCE_LABELS.buildTime
      : failed && !lastConfirmed ? SOURCE_LABELS.none
      : failed ? (latestLiveCheck.status === 'blocked' ? SOURCE_LABELS.blocked : SOURCE_LABELS.failed)
      : !lastConfirmed ? SOURCE_LABELS.none
      : lastConfirmed.basis === 'live check' ? SOURCE_LABELS.live : SOURCE_LABELS.earlier;
    const hand = handRecords ? handVerifiedView(handRecords.records?.[s.sourceId] ?? null, { pack: handRecords.pack, sourceId: s.sourceId, now: new Date(now).toISOString() }) : null;
    const buildTimeCapture = bt ? { basis: BUILD_TIME_BASIS, capturedAt: bt, text: buildTimeText(bt) } : null;
    return {
      sourceId: s.sourceId,
      title: s.title,
      url: s.url,
      label,
      statusSentence: [statusSentence({ latestLiveCheck, lastConfirmed, buildTimeCapture, staleReason: s.staleReason }), handVerifiedSentence(hand)].filter(Boolean).join(' '),
      lastHandVerified: handVerifiedOutput(hand),
      lastConfirmed,
      latestLiveCheck,
      lastConfirmedAt: lastConfirmed?.at ?? null,
      buildTimeCapture,
      hashShort: s.hashShort,
      stale: s.stale,
      staleReason: s.staleReason,
      needsNewLiveCheck: s.stale,
      liveCheckFailed: failed,
      liveCheckFailure: r?.liveCheckFailure ?? null,
    };
  });
  return out;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RESULT_TEXT = { true: 'needs counsellor review', unknown: 'cannot tell yet (case facts missing)', false: 'not matched' };
const sampleLabels = (cases) => (cases.some((c) => c.sampleData) ? ['SAMPLE DATA'] : []);
const evidenceRef = (e) => ({
  before: { label: e.archived.label, url: e.archived.url, archivedOn: String(e.archived.archivedAt ?? '').slice(0, 10) || null, quote: e.archived.quote },
  now: { label: e.live.label, url: e.live.url, effectiveFrom: e.live.effectiveFrom, quote: e.live.quote },
});

// Universities the counsellor recorded (D-057): university (the name; the key must NOT be `name`, which the PII guard blocks), status and the official admissions page, built from the pack list and
// the case's enum ids (never free text). Omitted when empty. Links only: nothing is compared, ordered by merit or scored.
const UNI_NOTE = 'Recorded by the counsellor. Check each official admissions page.';
const withUniversities = (c) => (c.universities?.length ? { universities: c.universities.map((u) => ({ university: u.name, status: u.status, officialPageUrl: u.url })) } : {});

// desk: output of buildDesk. effectiveFrom (optional, YYYY-MM-DD) filters rule changes by their start date.
export const affectedCasesOutput = (desk, { effectiveFrom } = {}) => {
  if (effectiveFrom !== undefined && effectiveFrom !== null && effectiveFrom !== '' && !DATE.test(effectiveFrom)) {
    return { error: 'Use a date like 2026-10-02.' };
  }
  const wanted = effectiveFrom ? desk.changes.filter((c) => c.effectiveFrom === effectiveFrom) : desk.changes;
  const changes = wanted.map((ch) => {
    const keyNum = (k) => Number(k.split('-')[1]);
    const hits = desk.cases.flatMap((c) => c.impacts.filter((i) => i.ruleId === ch.ruleId).map((i) => ({ c, i })))
      .sort((x, y) => keyNum(x.c.requestKey) - keyNum(y.c.requestKey));
    const affected = hits.filter(({ i }) => i.matched === true);
    const unknown = hits.filter(({ i }) => i.matched === 'unknown');
    const any = hits[0]?.i;
    return {
      ruleTitle: ch.ruleTitle,
      effectiveFrom: ch.effectiveFrom,
      lastConfirmedOnLivePage: ch.basis === BUILD_TIME_BASIS ? null : ch.lastConfirmedAt,
      basis: ch.basis ?? 'live check',
      verification: ch.basis === BUILD_TIME_BASIS ? buildTimeText(ch.buildTimeCapturedAt) : null,
      reviewState: desk.changes.find((c) => c.changeId === ch.changeId)?.reviewState === 'reviewed' ? 'reviewed by counsellors' : 'awaiting counsellor review',
      needsCounsellorConfirmation: Boolean(any?.needsCounsellorConfirmation),
      affectedCount: affected.length,
      cannotTellCount: unknown.length,
      affectedCases: affected.map(({ c, i }) => ({ requestKey: c.requestKey, why: i.matchedConditions, review: i.review?.stateText ?? 'Needs a decision', ...withUniversities(c) })),
      cannotTellCases: unknown.map(({ c, i }) => ({ requestKey: c.requestKey, missing: i.missingFacts, ...withUniversities(c) })),
      evidence: any ? evidenceRef(any.evidence) : null,
    };
  });
  const keys = (pred) => [...new Set(desk.cases.filter(pred).map((c) => c.requestKey))];
  const ruleIds = new Set(wanted.map((c) => c.ruleId));
  return {
    pack: desk.packId,
    labels: sampleLabels(desk.cases),
    filter: effectiveFrom ? { effectiveFrom } : null,
    totals: {
      casesChecked: desk.cases.length,
      ruleChanges: changes.length,
      casesNeedingReview: keys((c) => c.impacts.some((i) => ruleIds.has(i.ruleId) && i.matched === true)).length,
      casesCannotTellYet: keys((c) => !c.impacts.some((i) => ruleIds.has(i.ruleId) && i.matched === true) && c.impacts.some((i) => ruleIds.has(i.ruleId) && i.matched === 'unknown')).length,
    },
    changes,
    ...(changes.some((ch) => [...ch.affectedCases, ...ch.cannotTellCases].some((x) => x.universities)) ? { universitiesNote: UNI_NOTE } : {}),
    note: 'A match means the case needs counsellor review. It is not a decision or an outcome.',
  };
};

export const explainCaseOutput = (desk, requestKey) => {
  const c = desk.cases.find((x) => x.requestKey === requestKey);
  if (!c) return { requestKey, found: false, reason: 'This case has no ProofPass data yet.' };
  return {
    requestKey,
    labels: c.sampleData ? ['SAMPLE DATA'] : [],
    overall: RESULT_TEXT[String(c.matched)],
    rank: c.rank,
    whyRanked: c.chips.map((x) => x.text),
    caseFacts: c.factsStatus === 'ok' ? desk.factSchema.map((f) => ({ fact: f.label, value: c.facts[f.name] === null || c.facts[f.name] === 'unknown' ? 'not recorded yet' : typeof c.facts[f.name] === 'boolean' ? (c.facts[f.name] ? 'yes' : 'no') : f.valueLabels?.[c.facts[f.name]] ?? String(c.facts[f.name]) })) : [],
    factsStatus: c.factsStatus,
    missingFacts: c.missingFacts,
    ...(c.universities?.length ? { ...withUniversities(c), universitiesNote: UNI_NOTE } : {}),
    ruleChanges: c.impacts.map((i) => ({
      ruleTitle: i.ruleTitle,
      result: RESULT_TEXT[String(i.matched)],
      becauseCaseFacts: i.matchedConditions,
      missingFacts: i.missingFacts,
      needsCounsellorConfirmation: i.needsCounsellorConfirmation,
      whyConfirmationNeeded: i.needsCounsellorConfirmation ? i.confirmationReason : null,
      whatToCheck: i.reviewInstruction,
      counsellorReview: i.matched === true ? i.review?.stateText ?? 'Needs a decision' : null,
      evidence: evidenceRef(i.evidence),
    })),
    checklistToReVerify: c.checklist.filter((x) => x.displayStatus === 're_verify').map((x) => ({ item: x.title, reason: x.reVerifyReason, officialSource: x.evidence.url })),
    note: 'ProofPass flags cases for counsellor review. It does not decide outcomes.',
  };
};

// ---------- Phase 2 Part 1: Decision Receipts (P360-37) ----------
export const NOTHING_SENT =
  "Nothing has been sent to the student. Decisions are internal notes only. A student update reaches the student portal only after a counsellor uses 'Approve & publish' in Today's Desk, and no update has been published for this request.";
const sentText = (n, last) =>
  `${n} update${n === 1 ? '' : 's'} published to the student portal; the latest on ${String(last).slice(0, 10)}. Each one was approved by a counsellor with "Approve & publish" in Today's Desk. Nothing else has been sent.`;
const publishedView = (u) => ({
  publishedAt: u.publishedAt,
  language: LANG_NAME[u.language] ?? u.language,
  title: u.title,
  approvedByCounsellor: true,
  approvedVia: "Approve & publish in Today's Desk",
  aiAssistedTranslation: Boolean(u.aiAssisted),
  basedOnDecisions: u.receiptIds.length,
  textShownToStudent: u.text,
});
const LANG_NAME = { en: 'English', 'en-simple': 'Simple English', te: 'Telugu (AI-assisted translation, reviewed by counsellor)' };
const STATUS_TEXT = { current: 'current', superseded: 'superseded: needs re-review' };

export const caseReceiptsOutput = (desk, requestKey) => {
  const c = desk.cases.find((x) => x.requestKey === requestKey);
  if (!c) return { requestKey, found: false, reason: 'This case has no ProofPass data yet.', sentToStudent: false, studentUpdates: NOTHING_SENT };
  return {
    requestKey,
    labels: c.sampleData ? ['SAMPLE DATA'] : [],
    sentToStudent: c.studentUpdates.length > 0,
    studentUpdates: c.studentUpdates.length ? sentText(c.studentUpdates.length, c.studentUpdates[0].publishedAt) : NOTHING_SENT,
    publishedUpdates: c.studentUpdates.map(publishedView),
    receiptsReadable: c.receiptsStatus === 'ok',
    decisions: c.receipts.map((r) => ({
      receiptId: r.receiptId,
      ruleTitle: r.ruleTitle,
      officialVersion: r.ruleVersion,
      decision: r.decisionText,
      reason: r.reasonText,
      counsellorNote: r.note,
      engineReCheck: r.reEvaluation ? `${r.reEvaluation.before} -> ${r.reEvaluation.after}` : null,
      matchedCaseFacts: r.matchedConditions,
      decidedAt: r.decidedAt,
      status: STATUS_TEXT[r.status],
      whySuperseded: r.supersededReason,
      followUpTask: r.followUpTask,
      recordedAs: 'internal note on the request (not visible to the student)',
      evidence: r.evidence.map((e) => ({ label: e.label, url: e.url, lastConfirmedAt: e.lastConfirmedAt ?? null, archivedAt: e.archivedAt ?? null })),
    })),
    stillNeedsDecision: c.impacts.filter((i) => i.review?.needsDecision).map((i) => ({ ruleTitle: i.ruleTitle, state: i.review.stateText })),
    note: 'Decisions are made by counsellors. ProofPass records them; it never decides outcomes.',
  };
};
