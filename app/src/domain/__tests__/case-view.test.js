import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCaseView, DENIED } from '../case-view.js';

// SAMPLE DATA account ids (shape of real JSM customer ids, not real people).
const CUSTOMER_A = 'qm:sample:adv1-reporter';
const STUDENT2 = 'qm:sample:adv2-reporter';

// Fake JSM: ADV-1 reported by CUSTOMER_A with no participants; ADV-2 reported by STUDENT2.
const fakeJsm = () => {
  const calls = [];
  const requests = {
    'ADV-1': { reporter: CUSTOMER_A, participants: [] },
    'ADV-2': { reporter: STUDENT2, participants: [] },
  };
  return {
    calls,
    getReporterAccountId: async (key) => {
      calls.push(['reporter', key]);
      return requests[key]?.reporter;
    },
    getParticipantAccountIds: async (key) => {
      calls.push(['participants', key]);
      return requests[key]?.participants ?? [];
    },
  };
};

test('non-participant (student2) on ADV-1 gets nothing', async () => {
  const jsm = fakeJsm();
  const result = await getCaseView({ viewerAccountId: STUDENT2, requestKey: 'ADV-1' }, jsm);
  assert.deepEqual(result, DENIED);
  assert.deepEqual(Object.keys(result), ['visible'], 'denied response must carry no case data');
  assert.deepEqual(jsm.calls, [
    ['reporter', 'ADV-1'],
    ['participants', 'ADV-1'],
  ]);
});

test('student2 sees their own case ADV-2', async () => {
  const result = await getCaseView({ viewerAccountId: STUDENT2, requestKey: 'ADV-2' }, fakeJsm());
  assert.equal(result.visible, true);
  assert.equal(result.requestKey, 'ADV-2');
  assert.deepEqual(result.updates, []);
  assert.match(result.emptyText, /^No updates from your counsellor yet/);
  assert.equal(result.disclaimer, 'This is an update from your counsellor, not a visa decision.');
});

test('reporter of ADV-1 sees ADV-1', async () => {
  const result = await getCaseView({ viewerAccountId: CUSTOMER_A, requestKey: 'ADV-1' }, fakeJsm());
  assert.equal(result.visible, true);
  assert.equal(result.requestKey, 'ADV-1');
});

test('invalid request key is denied without calling JSM', async () => {
  const jsm = fakeJsm();
  const result = await getCaseView({ viewerAccountId: CUSTOMER_A, requestKey: '../ADV-1' }, jsm);
  assert.deepEqual(result, DENIED);
  assert.equal(jsm.calls.length, 0);
});

test('JSM lookup failure fails closed', async () => {
  const jsm = {
    getReporterAccountId: async () => {
      throw new Error('JSM API HTTP 500');
    },
    getParticipantAccountIds: async () => [],
  };
  const result = await getCaseView({ viewerAccountId: CUSTOMER_A, requestKey: 'ADV-1' }, jsm);
  assert.deepEqual(result, DENIED);
});
