// "Load sample cases" (P360-57, D-046): idempotent, capped at 3, label-checked removal, agents only, no new scopes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSampleCases, removeSampleCases, sampleStatus, SAMPLE_CASES, SAMPLE_LABEL, SAMPLE_LIMIT, sampleSummary } from '../sample-core.js';
import { makeDeskHandlers } from '../desk-core.js';
import { runLiveCheck, loadEngineState } from '../live-check.js';
import { buildDesk } from '../../domain/desk-model.js';
import { affectedCasesOutput } from '../../domain/copilot.js';
import { AGENT_PERMISSION, NOT_AGENT } from '../../domain/guard.js';
import { pack, memKvs, clock, blockedFetch, searchResponse, appDir } from './helpers.js';
import path from 'node:path';

const fakeJira = ({ types = [{ id: '10001', name: 'Task', subtask: false, hierarchyLevel: 0 }], deleteStatus = 204, seed = [], lagging = false } = {}) => {
  const issues = [...seed];
  let n = 100;
  const calls = { create: 0, del: [] };
  return {
    issues, calls,
    getSample: async (key) => { const i = issues.find((x) => x.key === key); return i ? { key: i.key, summary: i.summary, labels: i.labels, caseLabel: i.props?.['proofpass.case']?.label ?? null } : null; },
    searchSamples: async () => (lagging ? [] : issues).filter((i) => i.labels.includes(SAMPLE_LABEL)).map((i) => ({ key: i.key, summary: i.summary, labels: i.labels, caseLabel: i.props?.['proofpass.case']?.label ?? null })),
    listIssueTypes: async () => types,
    createIssue: async ({ fields, properties }) => {
      calls.create += 1;
      const key = `ADV-${++n}`;
      issues.push({ key, summary: fields.summary, labels: fields.labels, props: Object.fromEntries(properties.map((p) => [p.key, p.value])), fields });
      return { ok: true, status: 201, key };
    },
    deleteIssue: async (key) => { calls.del.push(key); if (deleteStatus === 204) issues.splice(issues.findIndex((i) => i.key === key), 1); return { ok: deleteStatus === 204, status: deleteStatus }; },
  };
};
const env = (jira) => ({ pack, projectKey: 'ADV', kvs: memKvs(), now: clock(), jira });

test('first click creates 3 SAMPLE DATA cases with valid facts, SAMPLE DATA summary and the sample label', async () => {
  const jira = fakeJira();
  const e0 = env(jira);
  const r = await loadSampleCases(e0);
  assert.equal(r.ok, true);
  assert.equal(r.created.length, 3);
  for (const i of jira.issues) {
    assert.ok(i.summary.startsWith('SAMPLE DATA – '));
    assert.ok(i.labels.includes(SAMPLE_LABEL) && i.labels.includes('SAMPLE_DATA'));
    assert.equal(i.props['proofpass.case'].label, 'SAMPLE DATA');
    assert.equal(i.fields.project.key, 'ADV');
    assert.equal(i.fields.issuetype.id, '10001');
  }
  assert.equal((await sampleStatus({ projectKey: 'ADV', kvs: e0.kvs, jira })).count, 3);
});

test('idempotent: a second click creates nothing; a partial set is completed, never above the cap of 3', async () => {
  const jira = fakeJira();
  const e = env(jira);
  await loadSampleCases(e);
  const again = await loadSampleCases(e);
  assert.deepEqual(again.created, []);
  assert.equal(jira.calls.create, 3);
  // only slot 1 exists -> exactly the two missing slots are created
  const partial = fakeJira();
  const s1 = SAMPLE_CASES[0];
  partial.issues.push({ key: 'ADV-1', summary: sampleSummary(s1), labels: [SAMPLE_LABEL, 'proofpass-sample-1'], props: { 'proofpass.case': { label: 'SAMPLE DATA' } } });
  const r = await loadSampleCases(env(partial));
  assert.equal(r.created.length, 2);
  assert.equal(partial.issues.length, SAMPLE_LIMIT);
});

test('Jira search index lag (seen live): a second click right after the first still creates nothing, and remove still finds them', async () => {
  const jira = fakeJira({ lagging: true });
  const e = env(jira);
  assert.equal((await loadSampleCases(e)).created.length, 3);
  assert.equal((await loadSampleCases({ ...e, kvs: e.kvs })).created.length, 0); // same install storage, search returns nothing yet
  assert.equal(jira.calls.create, 3);
  assert.equal((await sampleStatus({ projectKey: 'ADV', kvs: e.kvs, jira })).count, 3);
  const r = await removeSampleCases(e);
  assert.equal(r.removed.length, 3);
  assert.equal(jira.issues.length, 0);
});

test('Desk shows the new sample cases at once even while Jira search still returns nothing (direct read of remembered keys)', async () => {
  const jira = { ...fakeJira({ lagging: true }), getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }), projectExists: async () => true, searchCases: async () => searchResponse([]) };
  jira.getCaseIssue = async (key) => { const i = jira.issues.find((x) => x.key === key); return i ? { key: i.key, properties: i.props } : null; };
  const h = makeDeskHandlers({ pack, kvs: memKvs(), now: clock(), log() {}, jira, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au' });
  const ctx = { extension: { project: { key: 'ADV' } } };
  assert.equal((await h.getDesk({ context: ctx })).cases.length, 0);
  await h.loadSampleCases({ context: ctx });
  const d = await h.getDesk({ context: ctx });
  assert.equal(d.cases.length, 3);
  assert.ok(d.cases.every((c) => c.sampleData));
  assert.equal(d.sampleCases.count, 3);
});

test('lock: a click while another is running is refused and creates nothing (double click)', async () => {
  const jira = fakeJira();
  const e = env(jira);
  assert.equal(await e.kvs.setIfAbsent('sample-lock:ADV', { at: e.now() }, 60), true);
  const r = await loadSampleCases(e);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'in_progress');
  assert.equal(jira.calls.create, 0);
});

test('no usable issue type: nothing created and a plain error; subtask and epic types are never chosen', async () => {
  const jira = fakeJira({ types: [{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Epic', hierarchyLevel: 1 }] });
  const r = await loadSampleCases(env(jira));
  assert.equal(r.code, 'no_issue_type');
  assert.equal(jira.calls.create, 0);
  const svc = fakeJira({ types: [{ id: '5', name: 'Bug', hierarchyLevel: 0 }, { id: '6', name: 'Service request', hierarchyLevel: 0 }] });
  await loadSampleCases(env(svc));
  assert.equal(svc.issues[0].fields.issuetype.id, '6');
});

test('a Jira refusal stops at once and says what was created', async () => {
  const jira = fakeJira();
  const create = jira.createIssue;
  let k = 0;
  jira.createIssue = async (a) => (++k === 2 ? { ok: false, status: 403, key: null } : create(a));
  const r = await loadSampleCases(env(jira));
  assert.equal(r.ok, false);
  assert.equal(r.created.length, 1);
  assert.match(r.error, /HTTP 403/);
  assert.match(r.error, /Remove sample cases/);
});

test('remove deletes only issues that carry the sample label, SAMPLE DATA summary AND SAMPLE DATA property label', async () => {
  const jira = fakeJira();
  const e = env(jira);
  await loadSampleCases(e);
  jira.issues.push({ key: 'ADV-900', summary: 'A real student case', labels: [], props: {} });
  jira.issues.push({ key: 'ADV-901', summary: 'A real student case', labels: [SAMPLE_LABEL], props: { 'proofpass.case': { label: 'SAMPLE DATA' } } }); // label only
  jira.issues.push({ key: 'ADV-902', summary: 'SAMPLE DATA – lookalike', labels: [SAMPLE_LABEL], props: {} }); // no property label
  const r = await removeSampleCases(e);
  assert.equal(r.ok, true);
  assert.equal(r.removed.length, 3);
  assert.deepEqual(jira.issues.map((i) => i.key).sort(), ['ADV-900', 'ADV-901', 'ADV-902']);
  // a second removal removes nothing
  assert.equal((await removeSampleCases(e)).removed.length, 0);
});

test('remove reports a refusal by Jira without pretending success', async () => {
  const jira = fakeJira({ deleteStatus: 403 });
  const e = env(jira);
  await loadSampleCases(e);
  const r = await removeSampleCases(e);
  assert.equal(r.ok, false);
  assert.equal(r.failed.length, 3);
  assert.match(r.error, /proofpass-sample/);
});

test('handlers: agents only (refused before any Jira call), rate limited, and getDesk reports only a sample count', async () => {
  for (const agent of [false, true]) {
    const jira = { ...fakeJira(), getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } }), searchCases: async () => searchResponse([]), projectExists: async () => true };
    const h = makeDeskHandlers({ pack, kvs: memKvs(), now: clock(), log() {}, jira, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au' });
    const ctx = { extension: { project: { key: 'ADV' } } };
    if (!agent) {
      assert.deepEqual(await h.loadSampleCases({ context: ctx }), NOT_AGENT);
      assert.deepEqual(await h.removeSampleCases({ context: ctx }), NOT_AGENT);
      assert.equal(jira.calls.create, 0);
    } else {
      const d0 = await h.getDesk({ context: ctx });
      assert.deepEqual(d0.sampleCases, { count: 0 });
      assert.equal(d0.cases.length, 0);
      assert.equal((await h.loadSampleCases({ context: ctx })).created.length, 3);
      assert.deepEqual((await h.getDesk({ context: ctx })).sampleCases, { count: 3 });
      assert.equal((await h.loadSampleCases({ context: ctx })).created.length, 0);
      assert.equal((await h.removeSampleCases({ context: ctx })).removed.length, 3);
      assert.deepEqual((await h.getDesk({ context: ctx })).sampleCases, { count: 0 });
      await h.removeSampleCases({ context: ctx });
      const r = await h.removeSampleCases({ context: ctx }); // 4th write inside the minute: rate limited (limit 3)
      assert.equal(r.code, 'rate_limited');
    }
  }
});

test('the 3 sample cases make all five rule changes match on a fresh install (S1 blocked, build-time fallback) and give one "who is affected" example', async () => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: blockedFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now, log() {}, trigger: 'manual' });
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  const cases = SAMPLE_CASES.map((s, i) => ({ requestKey: `ADV-${i + 1}`, facts: s.facts }));
  const desk = buildDesk({ pack, changes, sourceStates, cases, now: now() });
  const matched = new Set(desk.cases.flatMap((c) => c.impacts.filter((i) => i.matched === true).map((i) => i.ruleId)));
  assert.equal(matched.size, pack.rules.length);
  assert.equal(desk.cases.filter((c) => c.sampleData).length, 3);
  const out = affectedCasesOutput(desk, { effectiveFrom: '2026-10-02' });
  assert.ok(out.totals.casesNeedingReview >= 2);
  assert.ok(out.changes.some((c) => c.affectedCount >= 1 && c.affectedCases.length >= 1));
  assert.ok(out.labels.includes('SAMPLE DATA'));
});

test('no new scopes: the manifest scope list is exactly the existing seven', () => {
  const manifest = readFileSync(path.join(appDir, 'manifest.yml'), 'utf8');
  const scopes = [...manifest.matchAll(/^\s+- ((?:read|write|storage)[a-z:\-]*)$/gm)].map((m) => m[1]);
  assert.deepEqual(scopes, ['read:jira-work', 'write:jira-work', 'read:servicedesk-request', 'storage:app', 'read:space:confluence', 'read:page:confluence', 'write:page:confluence']);
});
