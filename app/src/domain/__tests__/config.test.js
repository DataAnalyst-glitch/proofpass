// ProofPass Setup (Phase 1, D-049): config default/change, admin vs non-admin, and every consumer reading it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, saveConfig, validateConfig, caseKeyPattern, CONFIG_KEY, DEFAULT_CONFIG } from '../config.js';
import { makeDeskHandlers } from '../../resolvers/desk-core.js';
import { makeActions } from '../../actions/action-core.js';
import { ensureFollowUpTask } from '../../resolvers/review-core.js';
import { followUpTaskFields } from '../receipts.js';
import { buildStudentDraft } from '../student-update.js';
import { AGENT_PERMISSION } from '../guard.js';
import { pack, samples, memKvs, clock, okFetch, searchResponse } from '../../resolvers/__tests__/helpers.js';

const V2_DEFAULTS = { signOff: '', greetingStyle: 'default', alertDays: [14, 7, 3] };
const good = { consultancyName: 'Acme Study Abroad', caseProjectKey: 'STU', taskProjectKey: 'FUP', country: 'AU-500' };
const PROJECTS = [
  { key: 'ADV', name: 'Advisory', type: 'service_desk' },
  { key: 'STU', name: 'Students', type: 'service_desk' },
  { key: 'FUP', name: 'Follow-ups', type: 'software' },
  { key: 'OPS', name: 'Ops', type: 'service_desk' },
];

test('no saved config -> exactly today\'s defaults (ADV / PPW, Australia 500)', async () => {
  const c = await loadConfig(memKvs());
  assert.deepEqual({ ...c }, { ...DEFAULT_CONFIG, saved: false });
  assert.deepEqual(c.alertDays, [14, 7, 3]);
  assert.equal(c.caseProjectKey, 'ADV');
  assert.equal(c.taskProjectKey, 'PPW');
});

test('a saved config is read back; a corrupt stored value falls back to the defaults', async () => {
  const kvs = memKvs();
  await saveConfig(kvs, validateConfig(good).config);
  assert.deepEqual(await loadConfig(kvs), { ...good, ...V2_DEFAULTS, saved: true });
  await kvs.set(CONFIG_KEY, { consultancyName: '<script>', caseProjectKey: 'x', taskProjectKey: 1 });
  assert.equal((await loadConfig(kvs)).saved, false);
  const broken = { ...memKvs(), get: async () => { throw new Error('storage down'); } };
  assert.equal((await loadConfig(broken)).caseProjectKey, 'ADV');
});

test('validation: keys, name and country; unknown fields are dropped; no personal data in the name', () => {
  assert.equal(validateConfig({ ...good, caseProjectKey: ' stu ' }).config.caseProjectKey, 'STU');
  assert.equal(validateConfig({ ...good, extra: 'x', accountId: 'abc' }).config.accountId, undefined);
  for (const bad of [
    { ...good, consultancyName: '' }, { ...good, consultancyName: 'A' }, { ...good, consultancyName: 'x'.repeat(61) },
    { ...good, consultancyName: 'Acme <b>' }, { ...good, consultancyName: 'mail me@acme.com' }, { ...good, consultancyName: 'https://acme.example' },
    { ...good, consultancyName: 'Call 0412 345 678' }, { ...good, caseProjectKey: 'a b' }, { ...good, caseProjectKey: '1ABC' },
    { ...good, taskProjectKey: 'TOOLONGKEY99' }, { ...good, country: 'UK-STUDENT' }, null, 'x',
  ]) assert.equal(validateConfig(bad).ok, false, JSON.stringify(bad));
  assert.throws(() => caseKeyPattern('bad key'));
  assert.ok(caseKeyPattern('STU').test('STU-12') && !caseKeyPattern('STU').test('ADV-12'));
});

const deskHandlers = ({ admin = true, projects = PROJECTS, kvs = memKvs() } = {}) => {
  const logs = [];
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse(samples.cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts }))),
    projectExists: async () => true,
    isSiteAdmin: async () => admin,
    listProjects: async () => { if (!projects) throw new Error('HTTP 500'); return projects; },
  };
  const h = makeDeskHandlers({ pack, kvs, now: clock(), log: (l) => logs.push(l), fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira, confluence: {} });
  return { h, kvs, logs };
};
const ctx = (key) => ({ extension: { project: { key } } });

test('saveSetup: a Jira admin saves; the config is stored under ONE key with business fields only', async () => {
  const { h, kvs, logs } = deskHandlers();
  const r = await h.saveSetup({ payload: good, context: ctx('ADV') });
  assert.equal(r.ok, true);
  assert.equal(r.needsReopen, true);
  assert.deepEqual(await kvs.get(CONFIG_KEY), { ...good, ...V2_DEFAULTS });
  assert.ok(!logs.join('\n').includes('Acme'), 'the business name is not logged');
});

test('saveSetup: a non-admin is refused SERVER-SIDE and nothing is stored (even with a valid payload)', async () => {
  const { h, kvs } = deskHandlers({ admin: false });
  const r = await h.saveSetup({ payload: good, context: ctx('ADV') });
  assert.equal(r.code, 'not_admin');
  assert.equal(await kvs.get(CONFIG_KEY), undefined);
});

test('saveSetup: rejects unknown projects, a non-service case project, same project twice, and an unreadable project list', async () => {
  const { h, kvs } = deskHandlers();
  const run = (p) => h.saveSetup({ payload: { ...good, ...p }, context: ctx('ADV') });
  assert.match((await run({ caseProjectKey: 'NOPE' })).error, /not found/);
  assert.match((await run({ caseProjectKey: 'FUP', taskProjectKey: 'OPS' })).error, /not a Jira Service Management/);
  assert.match((await run({ taskProjectKey: 'NOPE' })).error, /not found/);
  assert.match((await run({ taskProjectKey: 'STU' })).error, /two different/);
  assert.equal((await deskHandlers({ projects: null }).h.saveSetup({ payload: good, context: ctx('ADV') })).code, 'projects_unavailable');
  assert.equal(await kvs.get(CONFIG_KEY), undefined);
});

test('getSetup: admin gets config + projects + countries; a non-admin only learns whether setup is saved', async () => {
  const a = await deskHandlers().h.getSetup({ context: ctx('ADV') });
  assert.equal(a.isAdmin, true);
  assert.equal(a.saved, false);
  assert.equal(a.config.caseProjectKey, 'ADV');
  assert.equal(a.projects.length, 4);
  assert.equal(a.countries[0].label, 'Australia – Student visa 500');
  const n = await deskHandlers({ admin: false }).h.getSetup({ context: ctx('ADV') });
  assert.equal(n.isAdmin, false);
  assert.equal(n.saved, false);
  assert.equal(n.projects, undefined);
  assert.equal(n.countries, undefined);
});

test('Desk: defaults still work from ADV; after Setup the Desk works from the new case project only and shows the name', async () => {
  const { h, kvs } = deskHandlers();
  const before = await h.getDesk({ context: ctx('ADV') });
  assert.ok(before.cases.length > 0 && !before.setup);
  assert.equal(before.setupSaved, false);
  await h.saveSetup({ payload: good, context: ctx('ADV') });
  const fromOld = await h.getDesk({ context: ctx('ADV') });
  assert.equal(fromOld.setup.blocking, true);
  assert.match(fromOld.setup.title, /Open Today's Desk from the STU project/);
  const fromNew = await h.getDesk({ context: ctx('STU') });
  assert.equal(fromNew.consultancyName, 'Acme Study Abroad');
  assert.equal(fromNew.setupSaved, true);
  assert.ok(fromNew.cases.length > 0);
  // every other desk handler refuses a project that is not the configured one
  const w = await h.saveCaseFacts({ context: ctx('ADV'), payload: { requestKey: 'ADV-1', facts: {} } });
  assert.equal(w.code, 'wrong_project');
  assert.equal(typeof (await kvs.get(CONFIG_KEY)), 'object');
});

test('sample cases are only loaded in the configured case project', async () => {
  const { h } = deskHandlers();
  await h.saveSetup({ payload: good, context: ctx('ADV') });
  const r = await h.loadSampleCases({ context: ctx('ADV') });
  assert.equal(r.code, 'wrong_project');
});

const actionsFor = async (config) => {
  const kvs = memKvs();
  if (config) await saveConfig(kvs, config);
  const seen = [];
  const jira = {
    getMyPermissions: async (projectKey) => { seen.push(['perm', projectKey]); return { permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }; },
    getIssue: async (key) => ({ ok: true, status: 'Open', projectKey: key.split('-')[0], summary: 'SAMPLE DATA x' }),
    searchCases: async (projectKey) => { seen.push(['search', projectKey]); return searchResponse([]); },
    projectExists: async () => true,
  };
  return { a: makeActions({ pack, kvs, jira, now: () => new Date('2026-12-10T00:00:00Z'), log: () => {}, logError: () => {} }), seen };
};

test('Rovo actions read the configured project: STU-1 works and ADV-1 is refused; defaults unchanged without a config', async () => {
  const { a, seen } = await actionsFor(good);
  assert.equal((await a.getCaseSnapshot({ requestKey: 'STU-1' }, {})).requestKey, 'STU-1');
  assert.equal((await a.getCaseSnapshot({ requestKey: 'ADV-1' }, {})).refused, true);
  await a.getAffectedCases({}, {});
  assert.deepEqual(seen.filter(([k]) => k === 'search').map((x) => x[1]), ['STU']);
  assert.ok(seen.filter(([k]) => k === 'perm').every((x) => x[1] === 'STU'));
  const d = await actionsFor(null);
  assert.equal((await d.a.getCaseSnapshot({ requestKey: 'ADV-1' }, {})).requestKey, 'ADV-1');
  assert.equal((await d.a.getCaseSnapshot({ requestKey: 'STU-1' }, {})).refused, true);
});

test('follow-up task: created in the configured task project and looked up there', async () => {
  const f = followUpTaskFields({ rule: { title: 'Rule' }, change: { toVersion: 'v1', evidence: { to: { label: 'OFFICIAL SOURCE', url: 'https://immi.homeaffairs.gov.au/x' } } }, requestKey: 'STU-1', sample: false, idempotencyLabel: 'ppkey-0123456789ab', taskProjectKey: 'FUP' });
  assert.equal(f.project.key, 'FUP');
  assert.equal(followUpTaskFields({ rule: { title: 'R' }, change: { toVersion: 'v1', evidence: { to: { label: 'L', url: 'https://immi.homeaffairs.gov.au/x' } } }, requestKey: 'ADV-1', sample: false, idempotencyLabel: 'ppkey-0123456789ab' }).project.key, 'PPW');
  const seen = [];
  const jira = {
    issueExists: async (k, i, p) => { seen.push(['exists', p]); return false; },
    findTasksByLabel: async (l, p) => { seen.push(['find', p]); return []; },
    createIssue: async ({ fields }) => { seen.push(['create', fields.project.key]); return { ok: true, status: 201, key: 'FUP-1' }; },
    linkIssues: async () => ({ ok: true }),
  };
  const out = await ensureFollowUpTask({ jira, kvs: memKvs(), now: () => '2026-12-10T00:00:00.000Z', record: { tasks: {} }, rule: { ruleId: 'R', title: 'Rule' }, change: { toVersion: 'v1', evidence: { to: { label: 'L', url: 'https://immi.homeaffairs.gov.au/x' } } }, requestKey: 'STU-1', sample: false, taskProjectKey: 'FUP' });
  assert.equal(out.taskKey, 'FUP-1');
  assert.deepEqual(seen, [['find', 'FUP'], ['create', 'FUP']]);
  const miss = await ensureFollowUpTask({ jira: { ...jira, createIssue: async () => ({ ok: false, status: 400 }) }, kvs: memKvs(), now: () => '2026-12-10T00:00:00.000Z', record: { tasks: {} }, rule: { ruleId: 'R', title: 'Rule' }, change: { toVersion: 'v1', evidence: { to: { label: 'L', url: 'https://immi.homeaffairs.gov.au/x' } } }, requestKey: 'STU-1', sample: false, taskProjectKey: 'FUP' });
  assert.match(miss.error, /follow-up project FUP was not found/);
});

test('student update: the consultancy name appears in the draft, and not at all when no name is set', () => {
  const c = { requestKey: 'STU-1', sampleData: false, receipts: [], checklist: [], studentUpdates: [] };
  for (const variant of ['english', 'simple']) {
    assert.match(buildStudentDraft({ pack, c, variant, consultancyName: 'Acme Study Abroad' }).text, /^From Acme Study Abroad\.$/m);
    assert.doesNotMatch(buildStudentDraft({ pack, c, variant }).text, /^From /m);
  }
});

// ---------- Phase 2: setup checklist ----------
import { buildSetupChecklist, ROVO_HINT, SAMPLE_PORTAL_NOTE } from '../setup.js';
import { NO_UPDATES_TEXT } from '../case-view.js';

const states = (x) => Object.fromEntries(buildSetupChecklist(x).map((i) => [i.id, i.state]));
const base = { config: { ...DEFAULT_CONFIG, saved: false }, caseProjectExists: true, taskProjectExists: true, realCases: 0, sampleCases: 0 };

test('checklist: honest states, no fake ticks (unsaved, unknown lookups, sample-only, real cases, Rovo is manual)', () => {
  assert.deepEqual(states(base), { 'setup-saved': 'todo', 'case-project': 'done', 'task-project': 'done', cases: 'todo', rovo: 'manual' });
  assert.deepEqual(states({ ...base, config: { ...base.config, saved: true, consultancyName: 'Acme' }, taskProjectExists: false, caseProjectExists: null, sampleCases: 3 }),
    { 'setup-saved': 'done', 'case-project': 'unknown', 'task-project': 'todo', cases: 'sample', rovo: 'manual' });
  assert.equal(states({ ...base, realCases: 2, sampleCases: 3 }).cases, 'done');
  const items = buildSetupChecklist({ ...base, sampleCases: 3 });
  assert.match(items.find((i) => i.id === 'cases').detail, /student panel cannot be tried/);
  assert.equal(items.find((i) => i.id === 'rovo').detail, ROVO_HINT);
  assert.match(ROVO_HINT, /ProofPass Copilot/);
  assert.match(ROVO_HINT, /plan that includes it/);
  assert.match(SAMPLE_PORTAL_NOTE, /without a portal request type/);
});

test('getDesk returns the checklist for the configured projects; a failing project lookup shows "unknown", never done', async () => {
  const { h } = deskHandlers();
  const r = await h.getDesk({ context: ctx('ADV') });
  const by = Object.fromEntries(r.setupChecklist.map((i) => [i.id, i]));
  assert.equal(by['setup-saved'].state, 'todo');
  assert.equal(by['case-project'].state, 'done');
  assert.equal(by.rovo.state, 'manual');
  const kvs = memKvs();
  await saveConfig(kvs, validateConfig(good).config);
  const logs = [];
  const h2 = makeDeskHandlers({ pack, kvs, now: clock(), log: (l) => logs.push(l), fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', confluence: {}, jira: {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse([]), projectExists: async () => { throw new Error('HTTP 500'); },
  } });
  const r2 = await h2.getDesk({ context: ctx('STU') });
  const by2 = Object.fromEntries(r2.setupChecklist.map((i) => [i.id, i]));
  assert.equal(by2['setup-saved'].state, 'done');
  assert.equal(by2['case-project'].state, 'unknown');
  assert.equal(by2['task-project'].state, 'unknown');
  assert.equal(by2.cases.state, 'todo');
  assert.ok(!JSON.stringify(r2.setupChecklist).includes('accountId'));
});

test('student empty state: says the counsellor approves everything and promises nothing about visas', () => {
  assert.match(NO_UPDATES_TEXT, /^No updates from your counsellor yet/);
  assert.match(NO_UPDATES_TEXT, /after they have checked and approved them/);
  assert.doesNotMatch(NO_UPDATES_TEXT, /will be (approved|granted)|guarantee|eligible/i);
});
