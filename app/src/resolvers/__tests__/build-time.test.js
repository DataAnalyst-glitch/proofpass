// R1 fallback (D-042): fresh install (empty storage), the student-500 page blocked by the site, the changes page readable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runLiveCheck, loadEngineState } from '../live-check.js';
import { buildTimeText, BUILD_TIME_BASIS } from '../../domain/build-time.js';
import { sourcesFromStates } from '../../domain/copilot.js';
import { buildDesk } from '../../domain/desk-model.js';
import { screenStudentText } from '../../engine/student-updates.js';
import { pack, samples, memKvs, clock, okFetch, s1BlockedS2Ok } from './helpers.js';

const S1_HOST = 'immi.homeaffairs.gov.au';
const freshAfterCheck = async () => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: s1BlockedS2Ok(), allowedHost: S1_HOST, kvs, now });
  return { kvs, now };
};

test('fresh install, S1 blocked + S2 ok: all five rule changes exist with basis "build-time capture", none live', async () => {
  const { kvs } = await freshAfterCheck();
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  assert.equal(changes.length, 5);
  for (const c of changes) {
    assert.equal(c.basis, BUILD_TIME_BASIS);
    assert.equal(c.lastConfirmedAt, null, 'never a live confirmation time');
    assert.equal(c.lastEvidenceState, 'build_time_capture');
    assert.equal(c.buildTimeCapturedAt, '2026-12-08T01:35:58.315Z');
  }
  assert.equal(sourceStates['AU500-S1'].lastConfirmedAt, null);
  assert.equal(sourceStates['AU500-S1'].buildTimeCapturedAt, '2026-12-08T01:35:58.315Z');
});

test('the fallback is never stored as a live change and does not apply before any check or after a live confirmation', async () => {
  const empty = await loadEngineState({ pack, kvs: memKvs() });
  assert.equal(empty.changes.length, 0, 'no check yet: nothing flagged, nothing invented');
  const kvs = memKvs();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: S1_HOST, kvs, now: clock() });
  const live = await loadEngineState({ pack, kvs });
  assert.equal(live.changes.length, 5);
  assert.ok(live.changes.every((c) => !c.basis && c.lastConfirmedAt), 'live confirmation keeps the live label');
});

test('Desk: cases are flagged, labels say build-time capture, nothing says live or last confirmed for those rules', async () => {
  const { kvs, now } = await freshAfterCheck();
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  const desk = buildDesk({ pack, changes, sourceStates, cases: samples.cases.map((c) => ({ ...c, receipts: null })), now: now(), receiptKey: 'k'.repeat(64) });
  assert.ok(desk.metrics.casesNeedingReview > 0);
  const expected = 'Verified from the official page at build time on 2026-12-08; the live check is blocked by the site';
  assert.equal(buildTimeText('2026-12-08T01:35:58.315Z'), expected);
  const s1 = desk.sources.find((s) => s.sourceId === 'AU500-S1');
  assert.equal(s1.buildTimeText, expected);
  assert.match(s1.fallbackLabel, /^Verified from the official page at build time on 2026-12-08/);
  assert.doesNotMatch(s1.fallbackLabel, /Last confirmed/);
  const impact = desk.cases.flatMap((c) => c.impacts).find((i) => i.matched === true);
  assert.equal(impact.change.basis, BUILD_TIME_BASIS);
  assert.equal(impact.change.verification, expected);
  assert.equal(impact.change.lastConfirmedAt, null);
  assert.ok(desk.changes.every((c) => c.basis === BUILD_TIME_BASIS && c.lastConfirmedAt === null));
});

test('Rovo/MCP source output: label and text say build-time capture, lastConfirmed stays null, never "live check"', async () => {
  const { kvs, now } = await freshAfterCheck();
  const { sourceStates } = await loadEngineState({ pack, kvs });
  const out = sourcesFromStates(sourceStates, new Date(now()));
  const s1 = out.sources.find((s) => s.sourceId === 'AU500-S1');
  assert.equal(s1.label, 'OFFICIAL SOURCE – build-time capture (live check blocked by the site)');
  assert.equal(s1.lastConfirmed, null);
  assert.equal(s1.latestLiveCheck.status, 'blocked');
  assert.equal(s1.buildTimeCapture.basis, BUILD_TIME_BASIS);
  assert.doesNotMatch(JSON.stringify(s1), /"basis":"live check"/);
  const s2 = out.sources.find((s) => s.sourceId === 'AU500-S2');
  assert.equal(s2.lastConfirmed.basis, 'live check', 'the readable source stays live');
  assert.equal(s2.buildTimeCapture, null);
});

test('student text: the build-time wording passes screening and never says "last confirmed"', () => {
  const url = 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500';
  const text = `- Student visa (subclass 500): ${url} (verified from the official page at build time on 2026-12-08)`;
  assert.deepEqual(screenStudentText(text, { allowedUrls: [url] }), []);
  assert.notEqual(screenStudentText(`${text} 2026-12-09`, { allowedUrls: [url] }).length, 0, 'other dates are still refused');
});
