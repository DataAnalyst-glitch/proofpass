import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requireAgent, rateLimit, cooldownState, AGENT_PERMISSION, NOT_AGENT, COOLDOWN_MS } from '../guard.js';

const perms = (agent, browse = true) => async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: browse } } });

test('requireAgent: a licensed agent of the project passes', async () => {
  const calls = [];
  const r = await requireAgent({ projectKey: 'ADV', getMyPermissions: async (k, p) => { calls.push([k, p]); return perms(true)(); } });
  assert.deepEqual(r, { ok: true, projectKey: 'ADV' });
  assert.deepEqual(calls, [['ADV', [AGENT_PERMISSION, 'BROWSE_PROJECTS']]]);
});

test('requireAgent fails closed: customer, no browse, bad key, missing data, error, throw', async () => {
  assert.equal((await requireAgent({ projectKey: 'ADV', getMyPermissions: perms(false) })).ok, false);
  assert.equal((await requireAgent({ projectKey: 'ADV', getMyPermissions: perms(true, false) })).ok, false);
  assert.equal((await requireAgent({ projectKey: 'adv; drop', getMyPermissions: perms(true) })).ok, false);
  assert.equal((await requireAgent({ projectKey: undefined, getMyPermissions: perms(true) })).ok, false);
  assert.equal((await requireAgent({ projectKey: 'ADV', getMyPermissions: async () => ({}) })).ok, false);
  assert.equal((await requireAgent({ projectKey: 'ADV', getMyPermissions: async () => null })).ok, false);
  assert.equal((await requireAgent({ projectKey: 'ADV', getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: 'true' }, BROWSE_PROJECTS: { havePermission: true } } }) })).ok, false);
  assert.equal((await requireAgent({ projectKey: 'ADV', getMyPermissions: async () => { throw new Error('HTTP 500'); } })).ok, false);
  assert.match(NOT_AGENT.error, /agents/);
});

const memKvs = () => { const m = new Map(); return { m, get: async (k) => m.get(k), set: async (k, v) => { m.set(k, structuredClone(v)); } }; };

test('rateLimit: allows up to the limit per window, then refuses with retryAfter; new window resets', async () => {
  const kvs = memKvs();
  let t = Date.parse('2026-12-08T00:00:00Z');
  const now = () => new Date(t).toISOString();
  for (let i = 0; i < 3; i += 1) assert.equal((await rateLimit({ kvs, name: 'case-write', limit: 3, windowMs: 60000, now })).ok, true);
  const refused = await rateLimit({ kvs, name: 'case-write', limit: 3, windowMs: 60000, now });
  assert.equal(refused.ok, false);
  assert.ok(refused.retryAfterSeconds > 0 && refused.retryAfterSeconds <= 60);
  t += 60000;
  assert.equal((await rateLimit({ kvs, name: 'case-write', limit: 3, windowMs: 60000, now })).ok, true);
  assert.deepEqual([...kvs.m.keys()], ['ratelimit:case-write']); // one key, no personal data
  assert.doesNotMatch(JSON.stringify([...kvs.m.values()]), /ADV|account/);
});

test('rateLimit rejects bad names', async () => {
  await assert.rejects(() => rateLimit({ kvs: memKvs(), name: 'x y', limit: 1, windowMs: 1, now: () => new Date().toISOString() }));
});

test('cooldownState: 6 h per source from the last attempt (success or failure)', () => {
  const now = '2026-12-08T10:00:00.000Z';
  assert.equal(COOLDOWN_MS, 6 * 60 * 60 * 1000);
  assert.deepEqual(cooldownState(null, now), { inCooldown: false, nextAllowedAt: null });
  assert.deepEqual(cooldownState({ lastAttemptAt: '2026-12-08T03:00:00.000Z' }, now), { inCooldown: false, nextAllowedAt: null });
  assert.equal(cooldownState({ lastAttemptAt: '2026-12-08T03:59:59.999Z' }, now).inCooldown, false);
  assert.equal(cooldownState({ lastAttemptAt: '2026-12-08T04:00:00.001Z' }, now).inCooldown, true);
  assert.deepEqual(cooldownState({ lastAttemptAt: '2026-12-08T09:00:00.000Z' }, now), { inCooldown: true, nextAllowedAt: '2026-12-08T15:00:00.000Z' });
  assert.deepEqual(cooldownState({ lastAttemptAt: 'garbage' }, now), { inCooldown: false, nextAllowedAt: null });
});
