import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOURCES,
  ALLOWED_HOST,
  extractMainText,
  sha256Hex,
  buildSourceRecord,
  RECORD_FIELDS,
  isBlockedResponse,
} from '../sources.js';

test('AU 500 pack has exactly S1 and S2 on the allowlisted host', () => {
  assert.deepEqual(
    SOURCES.map((s) => s.sourceId),
    ['AU500-S1', 'AU500-S2'],
  );
  for (const s of SOURCES) assert.equal(new URL(s.url).host, ALLOWED_HOST);
  assert.equal(ALLOWED_HOST, 'immi.homeaffairs.gov.au');
});

test('main text extraction drops scripts, styles, nav, header, footer and collapses whitespace', () => {
  const html = `<html><head><title>T</title><style>.a{}</style><script>var x=1;</script></head>
    <body><header>Site header</header><nav>Menu  links</nav>
    <main><h1>Student visa</h1><p>Rule   one.</p>
    <script>track()</script><p>Rule&nbsp;two &amp; three.</p></main>
    <footer>Footer text</footer></body></html>`;
  assert.equal(extractMainText(html), 'Student visa Rule one. Rule two & three.');
});

test('without <main>, body text is used minus boilerplate blocks', () => {
  const html = '<body><nav>N</nav><div>Hello\n\n  world</div><!-- c --><footer>F</footer></body>';
  assert.equal(extractMainText(html), 'Hello world');
});

test('hidden form state and attributes do not affect the text', () => {
  const a = '<main><input type="hidden" name="__VIEWSTATE" value="abc"/><p>Same</p></main>';
  const b = '<main><input type="hidden" name="__VIEWSTATE" value="xyz"/><p>Same</p></main>';
  assert.equal(extractMainText(a), extractMainText(b));
});

test('sha256 is deterministic and matches a known vector', () => {
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex('same text'), sha256Hex('same text'));
  assert.notEqual(sha256Hex('a'), sha256Hex('b'));
});

test('source record contains only allowed, non-personal fields', () => {
  const rec = buildSourceRecord({
    source: SOURCES[0],
    httpStatus: 200,
    text: 'Normalised page text',
    headers: { 'last-modified': 'Tue, 07 Oct 2026 00:00:00 GMT', etag: '"x1"', 'set-cookie': 'secret=1' },
    fetchedAt: '2026-12-08T10:00:00.000Z',
  });
  assert.deepEqual(Object.keys(rec).sort(), [...RECORD_FIELDS].sort());
  assert.equal(rec.sourceId, 'AU500-S1');
  assert.equal(rec.httpStatus, 200);
  assert.equal(rec.contentLength, Buffer.byteLength('Normalised page text', 'utf8'));
  assert.equal(rec.sha256, sha256Hex('Normalised page text'));
  assert.equal(rec.lastModified, 'Tue, 07 Oct 2026 00:00:00 GMT');
  assert.equal(rec.etag, '"x1"');
  assert.equal(JSON.stringify(rec).includes('secret'), false);
});

test('failed fetch produces a record with null hash and the real status', () => {
  const rec = buildSourceRecord({
    source: SOURCES[1],
    httpStatus: 403,
    text: null,
    headers: {},
    fetchedAt: '2026-12-08T10:00:00.000Z',
    error: 'HTTP 403',
  });
  assert.equal(rec.sha256, null);
  assert.equal(rec.contentLength, 0);
  assert.equal(rec.error, 'HTTP 403');
  assert.equal(rec.lastModified, null);
});

test('blocked responses are detected (403, 429, 503, challenge pages)', () => {
  assert.equal(isBlockedResponse(403, ''), true);
  assert.equal(isBlockedResponse(429, ''), true);
  assert.equal(isBlockedResponse(503, ''), true);
  assert.equal(isBlockedResponse(200, '<title>Just a moment...</title> cf-challenge'), true);
  assert.equal(isBlockedResponse(200, 'Please complete the CAPTCHA'), true);
  assert.equal(isBlockedResponse(200, '<main>Student visa (subclass 500)</main>'), false);
});

test('security review LOW-8: a long normal official page that mentions "access denied" is not treated as blocked', () => {
  const page = `<main>${'Student visa information. '.repeat(400)} If your visa is cancelled, access denied to ImmiAccount ...</main>`;
  assert.equal(isBlockedResponse(200, page), false);
  assert.equal(isBlockedResponse(200, `<title>Just a moment...</title>${'x'.repeat(6000)}`), true);
  assert.equal(isBlockedResponse(200, '<html>Access Denied</html>'), true);
});
