// Student-visible updates (Phase 2 Part 2). Stored ONLY after an explicit counsellor "Approve & publish" in the
// issue property `proofpass.studentUpdates`, HMAC-signed with the installation key so that text edited or added
// outside ProofPass is never shown to the student. Pure: no Forge imports.
import { sha256Hex } from './text.js';
import { objectSignature, PERSONAL } from './review.js';

export const STUDENT_UPDATES_PROPERTY = 'proofpass.studentUpdates';
export const UPDATES_SCHEMA = 1;
export const MAX_UPDATES = 10;
export const MAX_UPDATES_BYTES = 28 * 1024;
export const MAX_TEXT = 4000;
export const LANGUAGES = Object.freeze({ en: 'English', 'en-simple': 'Simple English', te: 'Telugu' });
export const AI_TRANSLATION_LABEL = 'AI-assisted translation — reviewed by counsellor';
const UPDATE_ID = /^upd-[0-9a-f]{16}$/;
const RECEIPT_ID = /^rcpt-[0-9a-f]{16}$/;
const ISO = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const KEYS = ['updateId', 'requestKey', 'publishedAt', 'language', 'title', 'text', 'citations', 'receiptIds', 'label', 'aiAssisted', 'translationOf', 'approvedByCounsellor', 'sig'];

export const emptyUpdates = () => ({ schema: UPDATES_SCHEMA, updates: [] });
export const textHash = (text) => sha256Hex(String(text)).slice(0, 16);

const URL_RE = /\b[a-z][a-z0-9+.-]*:\/\/[^\s)]+|\bwww\.[^\s)]+/gi;
// "(last confirmed ...)" is the current server form; "(checked ...)" stays accepted so updates published earlier still verify.
const CHECKED_DATE = /\((?:last confirmed|checked|verified from the official page at build time on) \d{4}-\d{2}-\d{2}\)/g;
const ISO_DATE = /\b\d{4}[/.-]\d{1,2}[/.-]\d{1,2}\b/;

// Screening for any text shown to the student (security review H1/M1):
// - every link must be EXACTLY one of the allowed citation URLs (official, allowlisted host);
// - the WHOLE text (not per line, not truncated) is checked for personal data; the only date allowed is the
//   server-generated "(last confirmed YYYY-MM-DD)" form (older "(checked YYYY-MM-DD)" still accepted).
export const screenStudentText = (text, { allowedUrls = [] } = {}) => {
  if (typeof text !== 'string' || !text.trim()) return ['text: required'];
  if (text.length > MAX_TEXT) return [`text: at most ${MAX_TEXT} characters`];
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return ['text: control characters'];
  const urls = text.match(URL_RE) ?? [];
  if (urls.some((u) => !allowedUrls.includes(u))) return ['text: contains a link that is not one of the official sources'];
  let rest = text.replace(CHECKED_DATE, ' ');
  for (const u of allowedUrls) rest = rest.split(u).join(' ');
  if (PERSONAL.some((re) => re.test(rest)) || ISO_DATE.test(rest)) return ['text: looks like it contains personal data (email, phone, id or date of birth)'];
  return [];
};

// Signed with a type tag so a student update and a receipt can never be confused (security review L4).
const updateSignature = (u, key) => objectSignature({ ...u, sig: undefined, __type: 'studentUpdate' }, key);

export const buildUpdate = ({ requestKey, publishedAt, language, title, text, citations, receiptIds, sample, translationOf = null, key }) => {
  const u = {
    updateId: `upd-${sha256Hex(`${requestKey}|${language}|${publishedAt}|${textHash(text)}`).slice(0, 16)}`,
    requestKey,
    publishedAt,
    language,
    title,
    text,
    citations,
    receiptIds,
    label: sample ? 'SAMPLE DATA' : null,
    aiAssisted: language === 'te',
    translationOf,
    approvedByCounsellor: true,
  };
  return { ...u, sig: updateSignature(u, key) };
};

export const updateProblems = (u, { requestKey, key, allowedHosts }) => {
  if (!u || typeof u !== 'object' || Array.isArray(u)) return ['update: object'];
  const p = [];
  if (Object.keys(u).some((k) => !KEYS.includes(k))) p.push('update: unexpected fields');
  if (!UPDATE_ID.test(u.updateId ?? '') || u.requestKey !== requestKey || !ISO(u.publishedAt)) p.push('update: id/request/time');
  if (!(u.language in LANGUAGES) || typeof u.title !== 'string' || u.title.length > 120) p.push('update: language/title');
  const hostOk = (url) => { try { const x = new URL(url); return x.protocol === 'https:' && allowedHosts.includes(x.host); } catch { return false; } };
  const citationsOk = Array.isArray(u.citations) && u.citations.length <= 10 && u.citations.every((c) => c && typeof c.title === 'string' && c.title.length <= 200
    && typeof c.url === 'string' && hostOk(c.url) && (c.lastConfirmedAt === null || ISO(c.lastConfirmedAt)) && Object.keys(c).length === 3);
  if (!citationsOk) p.push('update: citations');
  else if (screenStudentText(u.text, { allowedUrls: u.citations.map((c) => c.url) }).length) p.push('update: text');
  if (!Array.isArray(u.receiptIds) || !u.receiptIds.every((r) => RECEIPT_ID.test(r))) p.push('update: receiptIds');
  if (u.label !== null && u.label !== 'SAMPLE DATA') p.push('update: label');
  if (u.aiAssisted !== (u.language === 'te') || u.approvedByCounsellor !== true) p.push('update: flags');
  if (u.translationOf !== null && !UPDATE_ID.test(u.translationOf ?? '')) p.push('update: translationOf');
  if (!key || u.sig !== updateSignature(u, key)) p.push('update: signature');
  return p;
};

// Invalid, unsigned or edited updates are dropped one by one (the rest still shows); ok=false only when the record
// itself is malformed. Never throws.
export const readUpdatesRecord = (raw, opts) => {
  if (raw === null || raw === undefined) return { ok: true, value: emptyUpdates(), dropped: 0 };
  if (!raw || typeof raw !== 'object' || raw.schema !== UPDATES_SCHEMA || !Array.isArray(raw.updates)) return { ok: false, value: emptyUpdates(), dropped: 0 };
  // One bad update never hides the others (security review L2).
  const valid = raw.updates.slice(0, MAX_UPDATES).filter((u) => {
    try { return updateProblems(u, opts).length === 0; } catch { return false; }
  });
  return { ok: true, value: { schema: UPDATES_SCHEMA, updates: valid }, dropped: raw.updates.length - valid.length };
};

export const appendUpdates = (record, updates) => {
  let list = [...record.updates, ...updates];
  const size = (l) => Buffer.byteLength(JSON.stringify({ schema: UPDATES_SCHEMA, updates: l }));
  while (list.length > updates.length && (list.length > MAX_UPDATES || size(list) > MAX_UPDATES_BYTES)) list = list.slice(1);
  if (size(list) > MAX_UPDATES_BYTES || list.length > MAX_UPDATES) return { ok: false, value: null };
  return { ok: true, value: { schema: UPDATES_SCHEMA, updates: list } };
};
