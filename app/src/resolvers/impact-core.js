import { STUDENT_UPDATES_PROPERTY } from '../engine/student-updates.js';
// Case + source helpers shared by the desk resolvers, the scheduled check and Rovo actions.
// No Forge imports: Jira and fetch are injected so this is unit-testable.
//
// Privacy (D-009 / D-014):
// - Case facts and checklist statuses live ONLY in the Jira issue property `proofpass.case`.
// - Impact results (request key x rule) are computed on demand and returned to the caller;
//   they are never persisted and never logged. Logs carry counts and ids only.
import { validateCase, validateChecklistRecord, validateUniversitiesRecord, migrateLegacyFacts, applyChecklistUpdate, extractSearchableText, sha256Hex, MAX_HTML_CHARS } from '../engine/index.js';

export const CASE_PROPERTY = 'proofpass.case';
export const RECEIPTS_PROPERTY = 'proofpass.receipts';
export const MAX_CASES = 50;
export const KEY = /^([A-Z][A-Z0-9_]{1,9})-[1-9][0-9]{0,8}$/;

// deps.fetchPage(url) -> { status, ok, html, blocked } (throws on network error/timeout)
export const checkSource = async (source, { fetchPage, allowedHost, now }) => {
  const checkedAt = now();
  const fail = (extra) => ({ sourceId: source.sourceId, ok: false, httpStatus: null, blocked: false, text: null, sha256: null, checkedAt, ...extra });
  if (new URL(source.url).host !== allowedHost) return fail({ error: 'host not allowlisted' });
  try {
    const page = await fetchPage(source.url);
    if (!page.ok || page.blocked) return fail({ httpStatus: page.status ?? null, blocked: Boolean(page.blocked), error: `HTTP ${page.status} or blocked/challenge page` });
    if (typeof page.html !== 'string' || page.html.length > MAX_HTML_CHARS) return fail({ httpStatus: page.status, error: 'page too large or unreadable' });
    const text = extractSearchableText(page.html);
    if (!text) return fail({ httpStatus: page.status, error: 'empty page' });
    return { sourceId: source.sourceId, ok: true, httpStatus: page.status, blocked: false, text, sha256: sha256Hex(text), checkedAt, error: null };
  } catch (error) {
    return fail({ error: error instanceof Error ? error.message.slice(0, 200) : 'fetch failed' });
  }
};

// Search result -> case records. Only the key and the property are used (summary is never returned).
export const toCaseRecords = (searchResponse) =>
  (Array.isArray(searchResponse?.issues) ? searchResponse.issues : [])
    .filter((i) => KEY.test(String(i?.key ?? '')))
    .slice(0, MAX_CASES)
    .map((i) => ({ requestKey: i.key, facts: i?.properties?.[CASE_PROPERTY] ?? null, receipts: i?.properties?.[RECEIPTS_PROPERTY] ?? null, studentUpdates: i?.properties?.[STUDENT_UPDATES_PROPERTY] ?? null }));

const checkKey = (requestKey, projectKey) => {
  const m = KEY.exec(String(requestKey ?? ''));
  if (!m) return 'Invalid request key';
  if (m[1] !== projectKey) return 'Request is not in this project';
  return null;
};

const validateOpts = (pack) => ({ packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist ?? [], universities: pack.universities ?? null });

// Existing property value -> clean record (legacy facts migrated) or null if absent/invalid.
export const readStoredCase = (pack, stored) => {
  if (!stored) return null;
  const v = validateCase(migrateLegacyFacts(stored, pack.caseSchema).value, validateOpts(pack));
  return v.ok ? v.value : null;
};

// Stored record is present but invalid (e.g. facts need correcting): keep the valid label and every valid
// checklist entry so that correcting the facts never erases the SAMPLE label or verification history.
export const salvageEnvelope = (pack, raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  const labelOk = (label) => !validateCase({ pack: pack.packId, label }, validateOpts(pack)).errors.some((e) => e.startsWith('label:'));
  if ('label' in raw && labelOk(raw.label)) out.label = raw.label;
  const items = pack.checklist ?? [];
  if (raw.checklist && typeof raw.checklist === 'object' && !Array.isArray(raw.checklist)) {
    const kept = Object.fromEntries(Object.entries(raw.checklist).filter(([id, e]) => validateChecklistRecord({ [id]: e }, items).length === 0));
    if (Object.keys(kept).length) out.checklist = kept;
  }
  if (Array.isArray(raw.universities) && validateUniversitiesRecord(raw.universities, pack.universities ?? null).length === 0) out.universities = raw.universities;
  return out;
};

// Explicit counsellor action only. Client sends facts only; label + checklist are kept from the stored value.
// deps: { pack, projectKey, requestKey, facts, getProperty(key) -> {ok, status, value}, putProperty(key, value) -> {ok, status} }
export const saveCaseFacts = async ({ pack, projectKey, requestKey, facts, getProperty, putProperty }) => {
  const keyError = checkKey(requestKey, projectKey);
  if (keyError) return { error: keyError };
  if (facts === null || typeof facts !== 'object' || Array.isArray(facts)) return { error: 'Invalid case facts', errors: ['case: must be an object'] };
  if (['label', 'checklist'].some((k) => Object.hasOwn(facts, k))) return { error: 'Invalid case facts', errors: ['label and checklist cannot be set here'] };
  const got = await getProperty(requestKey);
  if (!got.ok && got.status !== 404) return { error: `Jira refused the read (HTTP ${got.status})` };
  const stored = got.ok ? readStoredCase(pack, got.value) ?? salvageEnvelope(pack, got.value) : null;
  const record = { ...facts, pack: pack.packId };
  if (stored && 'label' in stored) record.label = stored.label;
  if (stored?.checklist) record.checklist = stored.checklist;
  // Universities (D-056) are kept from the stored value unless the caller sends the field (an empty array clears it).
  if (!Object.hasOwn(facts, 'universities') && stored?.universities) record.universities = stored.universities;
  const v = validateCase(record, validateOpts(pack));
  if (!v.ok) return { error: 'Invalid case facts', errors: v.errors };
  const res = await putProperty(requestKey, v.value);
  if (!res.ok) return { error: `Jira refused the update (HTTP ${res.status})` };
  return { saved: true, requestKey, facts: v.value };
};

// Explicit counsellor action only. Status + server time only (no files, no contents).
export const saveChecklistItem = async ({ pack, projectKey, requestKey, itemId, status, now, getProperty, putProperty }) => {
  const keyError = checkKey(requestKey, projectKey);
  if (keyError) return { error: keyError };
  if (!(pack.checklist ?? []).some((i) => i.itemId === itemId)) return { error: 'Unknown checklist item' };
  const got = await getProperty(requestKey);
  if (!got.ok) return { error: got.status === 404 ? 'Save the case facts first' : `Jira refused the read (HTTP ${got.status})` };
  const stored = readStoredCase(pack, got.value);
  if (!stored) return { error: 'Case facts are invalid; correct them first' };
  let checklist;
  try {
    checklist = applyChecklistUpdate({ checklist: stored.checklist, items: pack.checklist, itemId, status, now: now() });
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Invalid update' };
  }
  const v = validateCase({ ...stored, checklist }, validateOpts(pack));
  if (!v.ok) return { error: 'Invalid checklist', errorCount: v.errors.length };
  const res = await putProperty(requestKey, v.value);
  if (!res.ok) return { error: `Jira refused the update (HTTP ${res.status})` };
  return { saved: true, requestKey, itemId, entry: v.value.checklist[itemId] };
};
