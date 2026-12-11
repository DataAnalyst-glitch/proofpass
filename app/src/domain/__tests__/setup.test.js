import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSetup, caseProjectNotFound, setupSteps } from '../setup.js';
import { DEFAULT_CONFIG } from '../config.js';
import { makeDeskHandlers } from '../../resolvers/desk-core.js';
import { makeActions } from '../../actions/action-core.js';
import { AGENT_PERMISSION } from '../guard.js';
import { pack, samples, memKvs, clock, okFetch, searchResponse } from '../../resolvers/__tests__/helpers.js';

const cfg = { ...DEFAULT_CONFIG };
const only = (...present) => async (key) => present.includes(key);

test('P360-54: ADV and PPW present -> no setup message', async () => {
  assert.equal(await checkSetup({ config: cfg, projectKey: 'ADV', projectExists: only('ADV', 'PPW') }), null);
});

test('P360-54: desk opened in another project, ADV missing -> blocking message names ADV and the steps', async () => {
  const s = await checkSetup({ config: cfg, projectKey: 'SUP', projectExists: only('SUP', 'PPW') });
  assert.equal(s.blocking, true);
  assert.deepEqual(s.missing, ['ADV']);
  assert.match(s.title, /needs the case project ADV/);
  assert.deepEqual(s.steps, setupSteps(cfg));
  assert.ok(s.steps.some((x) => /PPW/.test(x)) && s.steps.some((x) => /judge guide/i.test(x)));
});

test('P360-54: desk opened in another project while ADV exists -> says to open it from ADV', async () => {
  const s = await checkSetup({ config: cfg, projectKey: 'SUP', projectExists: only('ADV', 'PPW') });
  assert.equal(s.blocking, true);
  assert.deepEqual(s.missing, []);
  assert.match(s.title, /Open Today's Desk from the ADV project/);
});

test('P360-54: ADV present, PPW missing -> non-blocking warning', async () => {
  const s = await checkSetup({ config: cfg, projectKey: 'ADV', projectExists: only('ADV') });
  assert.equal(s.blocking, false);
  assert.deepEqual(s.missing, ['PPW']);
});

test('P360-54: a failing lookup never blocks (unknown is not missing)', async () => {
  const boom = async () => { throw new Error('HTTP 500'); };
  assert.equal(await checkSetup({ config: cfg, projectKey: 'ADV', projectExists: boom }), null);
});

const deskHandlers = (projectExists) => {
  const kvs = memKvs();
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse(samples.cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts }))),
    projectExists,
  };
  const logs = [];
  const h = makeDeskHandlers({ pack, kvs, now: clock(), log: (l) => logs.push(l), fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira, confluence: {} });
  return { h, logs };
};
const ctx = (key) => ({ extension: { project: { key } } });

test('P360-54: getDesk on a site without ADV returns only the setup message (no cases, no error, nothing read)', async () => {
  const { h, logs } = deskHandlers(only('SUP'));
  const r = await h.getDesk({ payload: {}, context: ctx('SUP') });
  assert.ok(r.setup && !r.error && !r.cases);
  assert.equal(r.setup.blocking, true);
  assert.ok(logs.some((l) => /setup needed/.test(l)));
});

test('P360-54: getDesk with ADV but no PPW still returns the desk, plus the warning', async () => {
  const { h } = deskHandlers(only('ADV'));
  const r = await h.getDesk({ payload: {}, context: ctx('ADV') });
  assert.ok(r.cases.length > 0);
  assert.equal(r.setup.blocking, false);
  assert.deepEqual(r.setup.missing, ['PPW']);
});

test('P360-54: getDesk on a fully prepared site has no setup field', async () => {
  const { h } = deskHandlers(only('ADV', 'PPW'));
  const r = await h.getDesk({ payload: {}, context: ctx('ADV') });
  assert.equal('setup' in r, false);
});

test('P360-54: Rovo case actions answer "ADV not found" instead of an error; sources action is unaffected', async () => {
  const jira = {
    getMyPermissions: async () => { throw new Error('HTTP 404'); },
    getIssue: async () => ({ ok: false, status: 404 }),
    searchCases: async () => { throw new Error('must not be called'); },
    projectExists: only('SUP'),
  };
  const a = makeActions({ pack, kvs: memKvs(), jira, now: () => new Date('2026-12-10T00:00:00Z'), log: () => {}, logError: () => {} });
  for (const [name, payload] of [['getCaseSnapshot', { requestKey: 'ADV-1' }], ['draftStudentUpdate', { requestKey: 'ADV-1' }], ['getAffectedCases', {}], ['explainCaseImpact', { requestKey: 'ADV-1' }], ['getCaseReceipts', { requestKey: 'ADV-1' }]]) {
    const r = await a[name](payload, {});
    assert.equal(r.refused, true, name);
    assert.equal(r.setup, true, name);
    assert.equal(r.reason, caseProjectNotFound('ADV'), name);
    assert.ok(!r.error, name);
  }
  const s = await a.getOfficialSources({}, {});
  assert.ok(!s.setup && !s.refused);
});
