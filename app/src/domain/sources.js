// Official-source fetch helpers (PHASE 0 SPIKE). Pure: no Forge imports.
// Records hold only public source metadata + a content hash. No page text, no
// personal data (D-009).
import { createHash } from 'node:crypto';

export const ALLOWED_HOST = 'immi.homeaffairs.gov.au';

export const SOURCES = Object.freeze([
  Object.freeze({
    sourceId: 'AU500-S1',
    title: 'Student visa (subclass 500)',
    url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500',
  }),
  Object.freeze({
    sourceId: 'AU500-S2',
    title: 'Changes to student visa application rules (500, 590)',
    url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/changes-to-student-visa-application-rules-500-590',
  }),
]);

export const PARSER_VERSION = 'p0-text-v1';

export const RECORD_FIELDS = Object.freeze([
  'sourceId',
  'url',
  'fetchedAt',
  'httpStatus',
  'contentLength',
  'sha256',
  'lastModified',
  'etag',
  'parserVersion',
  'error',
]);

const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };

const decodeEntities = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&[a-z]+;|&#39;/gi, (m) => ENTITIES[m.toLowerCase()] ?? ' ');

const dropBlocks = (html, tags) =>
  tags.reduce((acc, tag) => acc.replace(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}\\s*>`, 'gi'), ' '), html);

export const extractMainText = (html) => {
  if (typeof html !== 'string') return '';
  let s = html.replace(/<!--[\s\S]*?-->/g, ' ');
  s = dropBlocks(s, ['script', 'style', 'noscript', 'template', 'svg', 'head']);
  const main = s.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i);
  s = main ? main[1] : s;
  s = dropBlocks(s, ['nav', 'header', 'footer', 'form', 'aside', 'script']);
  s = s.replace(/<[^>]+>/g, ' ');
  return decodeEntities(s).replace(/\s+/g, ' ').trim();
};

export const sha256Hex = (text) => createHash('sha256').update(String(text), 'utf8').digest('hex');

const header = (headers, name) => {
  const v = headers && (headers[name] ?? headers[name.toLowerCase()]);
  return typeof v === 'string' && v.length > 0 ? v.slice(0, 200) : null;
};

export const buildSourceRecord = ({ source, httpStatus, text, headers, fetchedAt, error }) => ({
  sourceId: source.sourceId,
  url: source.url,
  fetchedAt,
  httpStatus: Number.isInteger(httpStatus) ? httpStatus : null,
  contentLength: typeof text === 'string' ? Buffer.byteLength(text, 'utf8') : 0,
  sha256: typeof text === 'string' && text.length > 0 ? sha256Hex(text) : null,
  lastModified: header(headers, 'last-modified'),
  etag: header(headers, 'etag'),
  parserVersion: PARSER_VERSION,
  error: error ? String(error).slice(0, 200) : null,
});

export const isBlockedResponse = (status, body) =>
  [401, 403, 429, 503].includes(status) ||
  /captcha|cf-challenge|just a moment\.\.\.|access denied|request unsuccessful\. incapsula/i.test(String(body || '').slice(0, 20000));
