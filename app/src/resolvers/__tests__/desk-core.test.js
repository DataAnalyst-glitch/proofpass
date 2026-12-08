import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDeskHandlers, scheduledCheck, WRITE_LIMIT } from '../desk-core.js';
import { NOT_AGENT, AGENT_PERMISSION } from '../../domain/guard.js';
import { pack, samples, memKvs, clock, okFetch, blockedFetch, searchResponse, HOURS } from './helpers.js';

const HANDLERS = ['getDesk', 'checkNow', 'saveCaseFacts', 'saveChecklistItem', 'writeDossier', 'decideImpact'];
const ctx = (key = 'ADV') => ({ extension: { project: { key } } });

const setup = ({ agent = true, fetchPage = okFetch(), permThrows = false } = {}) => {
  const kvs = memKvs();
  const now = clock();
  const props = new Map(samples.cases.map((c) => [c.requestKey, structuredClone(c.facts)]));
  const calls = { perms: [], search: 0, get: 0, put: [], confluence: [] };
  const pages = new Map();
  const jira = {
    getMyPermissions: async (projectKey, perms) => {
      calls.perms.push([projectKey, perms]);
      if (permThrows) throw new Error('HTTP 500');
      return { permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } };
    },
    searchCases: async () => { calls.search += 1; return searchResponse([...props].map(([requestKey, facts]) => ({ requestKey, facts }))); },
    getProperty: async (k) => { calls.get += 1; return props.has(k) ? { ok: true, status: 200, value: structuredClone(props.get(k)) } : { ok: false, status: 404 }; },
    putProperty: async (k, v) => { calls.put.push(k); props.set(k, structuredClone(v)); return { ok: true, status: 200 }; },
  };
  const confluence = {
    findSpace: async () => ({ id: '2883587' }),
    findPage: async () => pages.get('p') ?? null,
    createPage: async (spaceId, title, body) => { calls.confluence.push('create'); const p = { id: '9', version: { number: 1 }, body: { storage: { value: body } }, url: 'https://x/wiki/p' }; pages.set('p', p); return p; },
    updatePage: async (id, title, body, n) => { calls.confluence.push('update'); const p = { id, version: { number: n }, body: { storage: { value: body } }, url: 'https://x/wiki/p' }; pages.set('p', p); return p; },
  };
  const logs = [];
  const h = makeDeskHandlers({ pack, kvs, now, log: (l) => logs.push(l), fetchPage, allowedHost: 'immi.homeaffairs.gov.au', jira, confluence });
  return { h, kvs, now, calls, props, logs, fetchPage };
};

test('P360-17: every desk resolver refuses a non-agent BEFORE any Jira search/read/write, KVS write or fetch', async () => {
  for (const variant of [{ agent: false }, { permThrows: true }]) {
    const s = setup(variant);
    for (const name of HANDLERS) {
      const out = await s.h[name]({ payload: { requestKey: 'ADV-1', facts: {}, itemId: 'coe', status: 'collected' }, context: ctx() });
      assert.deepEqual(out, NOT_AGENT, `${name} ${JSON.stringify(variant)}`);
    }
    assert.equal(s.calls.search + s.calls.get + s.calls.put.length + s.calls.confluence.length + s.fetchPage.calls.length, 0);
    assert.equal(s.kvs.m.size, 0);
    assert.ok(s.logs.every((l) => /refused \((not_agent|check_failed)\)/.test(l)));
  }
});

test('P360-17: project key comes from the context only; missing/odd context fails closed without a permission call', async () => {
  const s = setup();
  for (const context of [undefined, {}, ctx('bad key'), ctx('')]) assert.deepEqual(await s.h.getDesk({ context, payload: { projectKey: 'ADV' } }), NOT_AGENT);
  assert.equal(s.calls.perms.length, 0);
  await s.h.getDesk({ context: ctx('ADV') });
  assert.deepEqual(s.calls.perms, [['ADV', [AGENT_PERMISSION, 'BROWSE_PROJECTS']]]);
});

test('getDesk (agent): ranked cases from the last confirmed engine state, no fetch', async () => {
  const s = setup();
  await scheduledCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs: s.kvs, now: s.now });
  const out = await s.h.getDesk({ context: ctx() });
  assert.equal(out.cases[0].requestKey, 'ADV-5');
  assert.equal(out.metrics.ruleChangesAwaitingReview, 5);
  assert.equal(s.fetchPage.calls.length, 0);
  assert.match(s.logs.at(-1), /^getDesk pack=AU-500 changes=5 cases=10 needingReview=6 reviewed=0 reVerify=5$/);
});

test('checkNow: one attempt per source, then refused inside the 6 h cooldown (no fetch)', async () => {
  const s = setup();
  const first = await s.h.checkNow({ context: ctx() });
  assert.equal(first.check.length, 2);
  assert.equal(first.desk.metrics.ruleChangesAwaitingReview, 5);
  assert.equal(s.fetchPage.calls.length, 2);
  s.now.advance(1 * HOURS);
  const second = await s.h.checkNow({ context: ctx() });
  assert.deepEqual({ refused: second.refused, code: second.code, nextAllowedAt: second.nextAllowedAt }, { refused: true, code: 'cooldown', nextAllowedAt: '2026-12-08T09:00:00.000Z' });
  assert.equal(s.fetchPage.calls.length, 2);
});

test('checkNow while blocked: desk still shows last confirmed changes with the failure label (D-019)', async () => {
  const s = setup();
  await s.h.checkNow({ context: ctx() });
  s.now.advance(6 * HOURS);
  const blocked = setup({ fetchPage: blockedFetch() });
  blocked.kvs.m = s.kvs.m;
  Object.assign(blocked.kvs, { get: s.kvs.get, set: s.kvs.set });
  blocked.now.set(s.now());
  const out = await blocked.h.checkNow({ context: ctx() });
  assert.equal(out.desk.metrics.ruleChangesAwaitingReview, 5);
  assert.match(out.desk.sources[0].fallbackLabel, /^Last confirmed 2026-12-08 03:00 UTC · live check failed \(blocked by the site, HTTP 403\)$/);
});

test('saveCaseFacts (agent): merges, keeps checklist + label; returns no fact echo; rate-limited', async () => {
  const s = setup();
  const { pack: p, label, checklist, ...facts } = samples.cases[4].facts;
  const out = await s.h.saveCaseFacts({ context: ctx(), payload: { requestKey: 'ADV-5', facts: { ...facts, familyJoinLater: false } } });
  assert.deepEqual(out, { saved: true, requestKey: 'ADV-5' });
  assert.deepEqual(s.props.get('ADV-5').checklist, checklist);
  const bad = await s.h.saveCaseFacts({ context: ctx(), payload: { requestKey: 'ADV-5', facts: { ...facts, passportNumber: 'X1' } } });
  assert.deepEqual(bad, { error: 'Invalid case facts', errorCount: 1 }); // passportNumber: personal data is not collected
  for (let i = 2; i < WRITE_LIMIT.limit; i += 1) await s.h.saveCaseFacts({ context: ctx(), payload: { requestKey: 'ADV-5', facts } });
  const limited = await s.h.saveChecklistItem({ context: ctx(), payload: { requestKey: 'ADV-5', itemId: 'coe', status: 'verified_by_counsellor' } });
  assert.equal(limited.code, 'rate_limited');
  assert.ok(limited.retryAfterSeconds > 0);
  s.now.advance(60 * 1000);
  const ok = await s.h.saveChecklistItem({ context: ctx(), payload: { requestKey: 'ADV-5', itemId: 'coe', status: 'verified_by_counsellor' } });
  assert.equal(ok.saved, true);
  assert.equal(ok.entry.verifiedAt, s.now());
  assert.ok([...s.kvs.m.keys()].every((k) => !/ADV/.test(k)));
});

test('re-verifying an item clears re_verify on the desk', async () => {
  const s = setup();
  await s.h.checkNow({ context: ctx() });
  let desk = await s.h.getDesk({ context: ctx() });
  assert.equal(desk.cases.find((c) => c.requestKey === 'ADV-6').checklist.find((i) => i.itemId === 'coe').displayStatus, 're_verify');
  await s.h.saveChecklistItem({ context: ctx(), payload: { requestKey: 'ADV-6', itemId: 'coe', status: 'verified_by_counsellor' } });
  desk = await s.h.getDesk({ context: ctx() });
  assert.equal(desk.cases.find((c) => c.requestKey === 'ADV-6').checklist.find((i) => i.itemId === 'coe').displayStatus, 'verified_by_counsellor');
  assert.equal(desk.metrics.itemsToReVerify, 4);
});

test('writeDossier (agent): create, then noop on same result, update only when a fingerprint/status changes (P360-15)', async () => {
  const s = setup();
  await s.h.checkNow({ context: ctx() });
  assert.equal((await s.h.writeDossier({ context: ctx() })).action, 'create');
  assert.equal((await s.h.writeDossier({ context: ctx() })).action, 'noop');
  s.now.advance(6 * HOURS);
  await s.h.checkNow({ context: ctx() }); // same pages, new times only
  s.now.advance(60 * 1000);
  assert.equal((await s.h.writeDossier({ context: ctx() })).action, 'noop');
  s.now.advance(6 * HOURS);
  const b = setup({ fetchPage: blockedFetch() });
  Object.assign(b.kvs, { get: s.kvs.get, set: s.kvs.set });
  b.now.set(s.now());
  await b.h.checkNow({ context: ctx() });
  s.now.set(b.now());
  const upd = await s.h.writeDossier({ context: ctx() });
  assert.deepEqual([upd.action, upd.version], ['update', 2]);
  assert.deepEqual(s.calls.confluence, ['create', 'update']);
});

test('handler errors are contained: generic message, nothing leaked', async () => {
  const s = setup();
  const h = makeDeskHandlers({ pack, kvs: s.kvs, now: s.now, log: () => {}, jira: { getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }), searchCases: async () => { throw new Error('Jira search failed (HTTP 500) secret'); } } });
  assert.deepEqual(await h.getDesk({ context: ctx() }), { error: 'ProofPass could not complete this request. No data was changed.' });
});
