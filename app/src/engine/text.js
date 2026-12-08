// Searchable text extraction for evidence quotes (parser p1-text-v2). Pure, generic.
// Many official pages embed their visible content as JSON inside HTML attributes
// (tab/accordion components). v1 (domain/sources.js) drops that content, so v2:
// 1) drops comments, <script>/<style>/<noscript>/<template>/<svg>/<head>;
// 2) keeps <main> when present;
// 3) decodes HTML entities, then JS string escapes (<, \n, \", \/);
// 4) strips tags, decodes entities again, normalises quotes/dashes/whitespace.
// Output is used to match verbatim quotes; it is never shown as rule text.
import { createHash } from 'node:crypto';

export const TEXT_PARSER_VERSION = 'p1-text-v2';

const NAMED = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"',
  ndash: '-', mdash: '-', hellip: '...', shy: '', zwsp: '',
};

export const decodeEntities = (s) =>
  String(s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => (Object.hasOwn(NAMED, name.toLowerCase()) ? NAMED[name.toLowerCase()] : ' '));

const BS = String.fromCharCode(92); // backslash, kept out of regex literals for clarity
const UNICODE_ESCAPE = new RegExp(`${BS}${BS}u([0-9a-fA-F]{4})`, 'g');
const WS_ESCAPE = new RegExp(`${BS}${BS}[nrt]`, 'g');
const CHAR_ESCAPE = new RegExp(`${BS}${BS}(["'/${BS}${BS}])`, 'g');

export const decodeJsEscapes = (s) =>
  String(s)
    .replace(UNICODE_ESCAPE, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(WS_ESCAPE, ' ')
    .replace(CHAR_ESCAPE, '$1');

// Linear-time scanners (no backtracking regex over untrusted HTML; security review MEDIUM 1).
// Input above MAX_HTML_CHARS is refused (empty text => the caller reports check_failed).
export const MAX_HTML_CHARS = 3_000_000;

// ASCII-only lower-casing keeps string length (and so indexes) identical to the original.
const asciiLower = (s) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
const isWordChar = (c) => c !== undefined && /[A-Za-z0-9_]/.test(c);

// Replace every `<!-- ... -->` with a space. An unclosed `<!--` and the rest are left as they are.
const stripComments = (s) => {
  let out = '';
  let i = 0;
  for (;;) {
    const start = s.indexOf('<!--', i);
    if (start === -1) break;
    const end = s.indexOf('-->', start + 4);
    if (end === -1) break;
    out += `${s.slice(i, start)} `;
    i = end + 3;
  }
  return out + s.slice(i);
};

// Index of `<tag` (followed by a non-word char) at or after `from`, or -1.
const findOpen = (lower, tag, from) => {
  for (let i = lower.indexOf(`<${tag}`, from); i !== -1; i = lower.indexOf(`<${tag}`, i + 1)) {
    if (!isWordChar(lower[i + tag.length + 1])) return i;
  }
  return -1;
};

// Index just after `</tag\s*>` at or after `from`, or -1.
const findCloseEnd = (lower, tag, from) => {
  for (let i = lower.indexOf(`</${tag}`, from); i !== -1; i = lower.indexOf(`</${tag}`, i + 1)) {
    let j = i + tag.length + 2;
    while (j < lower.length && /\s/.test(lower[j])) j += 1;
    if (lower[j] === '>') return j + 1;
  }
  return -1;
};

// Replace every `<tag ...> ... </tag>` block (non-greedy, case-insensitive) with a space.
const dropBlock = (s, tag) => {
  const lower = asciiLower(s);
  let out = '';
  let i = 0;
  for (;;) {
    const start = findOpen(lower, tag, i);
    if (start === -1) break;
    const end = findCloseEnd(lower, tag, start + tag.length + 1);
    if (end === -1) break;
    out += `${s.slice(i, start)} `;
    i = end;
  }
  return out + s.slice(i);
};

const dropBlocks = (html, tags) => tags.reduce(dropBlock, html);

// Content between the first `<main ...>` and the LAST `</main\s*>`, or null.
const mainContent = (s) => {
  const lower = asciiLower(s);
  const open = findOpen(lower, 'main', 0);
  if (open === -1) return null;
  const openEnd = lower.indexOf('>', open);
  if (openEnd === -1) return null;
  for (let close = lower.lastIndexOf('</main'); close > openEnd; close = lower.lastIndexOf('</main', close - 1)) {
    let j = close + 6;
    while (j < lower.length && /\s/.test(lower[j])) j += 1;
    if (lower[j] === '>') return s.slice(openEnd + 1, close);
  }
  return null;
};

// Canonical form used on BOTH sides of a quote match (page text and pack quote).
export const normaliseText = (s) =>
  String(s)
    .replace(/[​-‍⁠﻿]/g, '')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/ /g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const extractSearchableText = (html) => {
  if (typeof html !== 'string' || html.length === 0 || html.length > MAX_HTML_CHARS) return '';
  let s = stripComments(html);
  s = dropBlocks(s, ['script', 'style', 'noscript', 'template', 'svg', 'head']);
  const main = mainContent(s);
  if (main !== null) s = main;
  s = decodeJsEscapes(decodeEntities(s));
  s = stripComments(s);
  s = dropBlocks(s, ['script', 'style']);
  s = s.replace(/<\/?[a-zA-Z][^<>]*>/g, ' ');
  s = decodeEntities(s);
  return normaliseText(s);
};

export const sha256Hex = (text) => createHash('sha256').update(String(text), 'utf8').digest('hex');

export const containsQuote = (text, quote) => {
  const q = normaliseText(quote);
  return q.length > 0 && normaliseText(text).includes(q);
};
