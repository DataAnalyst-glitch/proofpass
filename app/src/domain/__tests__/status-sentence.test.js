import test from 'node:test';
import assert from 'node:assert/strict';
import { sourcesFromStates } from '../copilot.js';
import { statusSentence } from '../status-sentence.js';

const NOW = new Date('2026-12-10T12:00:00Z');
const BT = '2026-12-08T01:35:58Z';
const base = { sourceId: 'AU500-S1' };
const first = (st) => sourcesFromStates({ 'AU500-S1': { ...base, ...st } }, NOW).sources.find((x) => x.sourceId === 'AU500-S1');

test('state 1: live confirmed uses "Live check ... succeeded"', () => {
  const s = first({ lastConfirmedAt: '2026-12-10T10:00:00Z', lastConfirmedSha256: 'abc123abc123abc', lastAttemptAt: '2026-12-10T10:00:00Z', lastAttempt: { ok: true, httpStatus: 200 } });
  assert.match(s.statusSentence, /^Live check on 2026-12-10 10:00 UTC succeeded/);
});
test('state 2: build-time capture, live check blocked: never "last confirmed" or "live" success', () => {
  const s = first({ buildTimeCapturedAt: BT, lastAttemptAt: '2026-12-10T05:00:00Z', lastAttempt: { ok: false, blocked: true, httpStatus: 403, reason: 'blocked' } });
  assert.equal(s.statusSentence, 'Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. The latest live check on 2026-12-10 05:00 UTC was blocked by the site (HTTP 403). This is not a live check.');
  assert.doesNotMatch(s.statusSentence, /last confirmed|succeeded/i);
});
test('state 3: blocked and never captured', () => {
  const s = first({ lastAttemptAt: '2026-12-10T05:00:00Z', lastAttempt: { ok: false, blocked: true, httpStatus: 403, reason: 'blocked' } });
  assert.equal(s.statusSentence, 'The latest live check on 2026-12-10 05:00 UTC was blocked by the site (HTTP 403), and ProofPass has no confirmed result or build-time capture for this source.');
});
test('state 4: check_failed (not blocked, never confirmed)', () => {
  const s = first({ lastAttemptAt: '2026-12-10T05:00:00Z', lastAttempt: { ok: false, blocked: false, httpStatus: 200, reason: 'check_failed' } });
  assert.equal(s.statusSentence, 'The live check on 2026-12-10 05:00 UTC did not complete and this source has never been confirmed live.');
  assert.doesNotMatch(s.statusSentence, /last confirmed/i);
});
test('extras: blocked after an earlier confirmation, stale, and never checked', () => {
  const blocked = first({ lastConfirmedAt: '2026-12-08T01:56:00Z', lastConfirmedSha256: 'abc', lastAttemptAt: '2026-12-10T05:00:00Z', lastAttempt: { ok: false, blocked: true, httpStatus: 403, reason: 'blocked' } });
  assert.match(blocked.statusSentence, /blocked by the site \(HTTP 403\)\. The last confirmed result is from 2026-12-08 01:56 UTC; ProofPass keeps using it\.$/);
  const old = first({ lastConfirmedAt: '2026-11-01T01:56:00Z', lastConfirmedSha256: 'abc', lastAttemptAt: '2026-11-01T01:56:00Z', lastAttempt: { ok: true, httpStatus: 200 } });
  assert.match(old.statusSentence, /more than 7 days ago\. This source needs a new live check/);
  assert.equal(statusSentence({}), 'This source has not been checked yet.');
  assert.match(statusSentence({ buildTimeCapture: { capturedAt: BT } }), /^This source has not been checked yet\. Verified from the official page at build time on 2026-12-08\. This is not a live check\.$/);
});
