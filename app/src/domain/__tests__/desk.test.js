import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRecentRequestsJql, toDeskRows, DESK_LIMIT } from '../desk.js';

test('desk shows the 5 most recent requests', () => {
  assert.equal(DESK_LIMIT, 5);
});

test('JQL is bounded to the current project and ordered newest first', () => {
  assert.equal(buildRecentRequestsJql('ADV'), 'project = "ADV" ORDER BY created DESC');
});

test('JQL builder rejects invalid or injected project keys', () => {
  for (const bad of ['', 'adv', 'ADV" OR project != "X', 'ADV ORDER BY', null, undefined, 'A']) {
    assert.throws(() => buildRecentRequestsJql(bad), /Invalid project key/);
  }
});

test('search response maps to key, summary, status rows', () => {
  const rows = toDeskRows({
    issues: [
      { key: 'ADV-2', fields: { summary: 'Second', status: { name: 'Waiting for support' } } },
      { key: 'ADV-1', fields: { summary: 'First', status: { name: 'Resolved' } } },
    ],
  });
  assert.deepEqual(rows, [
    { key: 'ADV-2', summary: 'Second', status: 'Waiting for support' },
    { key: 'ADV-1', summary: 'First', status: 'Resolved' },
  ]);
});

test('mapping tolerates missing fields and caps at the desk limit', () => {
  const issues = Array.from({ length: 8 }, (_, i) => ({ key: `ADV-${i + 1}` }));
  const rows = toDeskRows({ issues });
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0], { key: 'ADV-1', summary: '', status: 'Unknown' });
});

test('mapping of an empty or malformed response is an empty list', () => {
  assert.deepEqual(toDeskRows({}), []);
  assert.deepEqual(toDeskRows(null), []);
});
