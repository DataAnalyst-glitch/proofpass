// Server-side guards for desk resolvers and Rovo actions (P360-17). Pure: Jira and KVS are injected.
// - requireAgent: the CALLER must hold the JSM "Service project agent" permission (only licensed
//   agents of that service project can) and Browse projects, checked AS THE USER via
//   GET /rest/api/3/mypermissions?projectKey=… (scope read:jira-work, already granted). Fails closed.
// - rateLimit: one fixed-window counter per action name in KVS (no account ids, no case keys: D-009).
// - cooldownState: D-019 per-source cooldown for live official-source checks.

export const AGENT_PERMISSION = 'SERVICEDESK_AGENT';
export const COOLDOWN_MS = 6 * 60 * 60 * 1000;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;
const NAME = /^[a-z][a-z0-9-]{1,40}$/;

export const NOT_AGENT = Object.freeze({
  error: 'ProofPass desk actions are only available to service desk agents of this project.',
  code: 'not_agent',
});

// getMyPermissions(projectKey, permissionKeys[]) must call Jira AS THE CALLING USER and resolve to
// the mypermissions JSON ({ permissions: { KEY: { havePermission } } }).
export const requireAgent = async ({ projectKey, getMyPermissions }) => {
  if (typeof projectKey !== 'string' || !PROJECT_KEY.test(projectKey)) return { ok: false, reason: 'no_project' };
  try {
    const res = await getMyPermissions(projectKey, [AGENT_PERMISSION, 'BROWSE_PROJECTS']);
    const p = res?.permissions;
    const ok = p?.[AGENT_PERMISSION]?.havePermission === true && p?.BROWSE_PROJECTS?.havePermission === true;
    return ok ? { ok: true, projectKey } : { ok: false, reason: 'not_agent' };
  } catch {
    return { ok: false, reason: 'check_failed' };
  }
};

// Fixed window, best effort (KVS has no atomic increment; a race can let one extra call through).
export const rateLimit = async ({ kvs, name, limit, windowMs, now }) => {
  if (!NAME.test(name ?? '')) throw new Error('invalid rate limit name');
  const t = Date.parse(now());
  const key = `ratelimit:${name}`;
  const cur = await kvs.get(key);
  const fresh = !cur || typeof cur.windowStart !== 'number' || t - cur.windowStart >= windowMs || t < cur.windowStart;
  const state = fresh ? { windowStart: t, count: 0 } : { windowStart: cur.windowStart, count: Number(cur.count) || 0 };
  if (state.count >= limit) return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((state.windowStart + windowMs - t) / 1000)) };
  await kvs.set(key, { windowStart: state.windowStart, count: state.count + 1 });
  return { ok: true };
};

export const cooldownState = (sourceState, nowIso, cooldownMs = COOLDOWN_MS) => {
  const last = Date.parse(sourceState?.lastAttemptAt ?? '');
  if (Number.isNaN(last)) return { inCooldown: false, nextAllowedAt: null };
  const next = last + cooldownMs;
  return Date.parse(nowIso) < next ? { inCooldown: true, nextAllowedAt: new Date(next).toISOString() } : { inCooldown: false, nextAllowedAt: null };
};
