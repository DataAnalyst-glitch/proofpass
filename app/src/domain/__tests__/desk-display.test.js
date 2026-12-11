import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDesk } from '../desk-model.js';
import { reviewedTail, showOwnDeskHeading } from '../desk-display.js';
import { runLiveCheck, loadEngineState } from '../../resolvers/live-check.js';
import { pack, samples, memKvs, clock, okFetch } from '../../resolvers/__tests__/helpers.js';

// 2.8.1 (D-053): two display fixes. Zero cases must not read "5 of 5 reviewed"; Setup shows our heading once.
const deskWith = async (cases, aggregates = null) => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  return buildDesk({ pack, changes, sourceStates, cases: cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts })), now: now(), aggregates });
};

test('zero cases, 0 decisions: 0 of 5 reviewed, awaiting 5, no "fully reviewed" claim', async () => {
  const desk = await deskWith([]);
  assert.equal(desk.cases.length, 0);
  assert.equal(desk.metrics.ruleChangesTotal, 5);
  assert.equal(desk.metrics.ruleChangesReviewed, 0);
  assert.equal(desk.metrics.ruleChangesAwaitingReview, 5);
  assert.equal(desk.metrics.decisionsRecorded, 0);
  assert.equal(reviewedTail(desk), 'no cases yet, so none reviewed.');
  assert.doesNotMatch(reviewedTail(desk), /fully reviewed/);
});

test('zero cases, 1 decision recorded: still 0 of 5 (decisions are anonymous counts, not per rule change); decision count kept', async () => {
  const desk = await deskWith([], { counts: { confirmed: 1 }, durationsMs: [60000] });
  assert.equal(desk.metrics.ruleChangesReviewed, 0);
  assert.equal(desk.metrics.ruleChangesAwaitingReview, 5);
  assert.equal(desk.metrics.decisionsRecorded, 1);
  assert.doesNotMatch(reviewedTail(desk), /fully reviewed/);
});

test('zero cases: changes[].reviewState (read by the agent) is unchanged by the metric fix', async () => {
  const desk = await deskWith([]);
  assert.deepEqual([...new Set(desk.changes.map((c) => c.reviewState))], ['reviewed']);
});

test('one or more cases: behaviour unchanged', async () => {
  const all = await deskWith(samples.cases);
  assert.equal(all.metrics.ruleChangesReviewed, 0);
  assert.equal(all.metrics.ruleChangesAwaitingReview, 5);
  assert.equal(reviewedTail(all), '0 fully reviewed by counsellors.');
  const one = await deskWith(samples.cases.filter((c) => c.requestKey === 'ADV-1')); // not matched by any rule: nothing needs a decision
  assert.equal(one.cases.length, 1);
  assert.equal(one.metrics.ruleChangesReviewed, 5);
  assert.equal(reviewedTail(one), '5 fully reviewed by counsellors.');
});

test('Setup heading: our own "Today\'s Desk" heading is hidden before Setup is saved and kept once configured', () => {
  assert.equal(showOwnDeskHeading({ saved: false, isAdmin: true }), false);
  assert.equal(showOwnDeskHeading(null), false);
  assert.equal(showOwnDeskHeading(undefined), false);
  assert.equal(showOwnDeskHeading({ saved: true, isAdmin: true }), true);
});
