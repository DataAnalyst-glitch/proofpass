import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canViewCase, isValidIssueKey } from '../access.js';

const REPORTER = '712020:aaaa-reporter';
const PARTICIPANT = '712020:bbbb-participant';
const STRANGER = '712020:cccc-stranger';

test('reporter can view their own case', () => {
  assert.equal(
    canViewCase({ viewerAccountId: REPORTER, reporterAccountId: REPORTER, participantAccountIds: [] }),
    true,
  );
});

test('request participant can view the case', () => {
  assert.equal(
    canViewCase({
      viewerAccountId: PARTICIPANT,
      reporterAccountId: REPORTER,
      participantAccountIds: [PARTICIPANT],
    }),
    true,
  );
});

test('unrelated account cannot view the case', () => {
  assert.equal(
    canViewCase({
      viewerAccountId: STRANGER,
      reporterAccountId: REPORTER,
      participantAccountIds: [PARTICIPANT],
    }),
    false,
  );
});

test('missing viewer account id is denied (fail closed)', () => {
  for (const viewerAccountId of [undefined, null, '', '   ']) {
    assert.equal(
      canViewCase({ viewerAccountId, reporterAccountId: REPORTER, participantAccountIds: [] }),
      false,
    );
  }
});

test('missing reporter does not grant access by matching an empty viewer', () => {
  assert.equal(
    canViewCase({ viewerAccountId: '', reporterAccountId: '', participantAccountIds: [''] }),
    false,
  );
  assert.equal(
    canViewCase({ viewerAccountId: STRANGER, reporterAccountId: undefined, participantAccountIds: undefined }),
    false,
  );
});

test('participant list that is not an array is ignored, not trusted', () => {
  assert.equal(
    canViewCase({ viewerAccountId: STRANGER, reporterAccountId: REPORTER, participantAccountIds: STRANGER }),
    false,
  );
});

test('issue key validation accepts JSM keys and rejects path manipulation', () => {
  assert.equal(isValidIssueKey('ADV-1'), true);
  assert.equal(isValidIssueKey('ADV2-123'), true);
  for (const bad of ['', 'adv-1', 'ADV', 'ADV-', '../ADV-1', 'ADV-1/comment', 'ADV-1?x=1', null, 42]) {
    assert.equal(isValidIssueKey(bad), false, `expected ${String(bad)} to be rejected`);
  }
});
