// Thin wrapper over @forge/kvs that adds atomic create-if-absent (keyPolicy FAIL_IF_EXISTS) for locks and
// idempotency markers, and the secret store for the receipt signing key. Injected so tests use memKvs().
import { randomUUID } from 'node:crypto';

const ttlOf = (s) => (s ? { ttl: s % 86400 === 0 ? { unit: 'DAYS', value: s / 86400 } : { unit: 'SECONDS', value: s } } : {});

export const makeStore = (k) => ({
  get: (key) => k.get(key),
  set: (key, value, ttlS) => k.set(key, value, ttlS ? ttlOf(ttlS) : undefined),
  delete: (key) => k.delete(key),
  // true only if THIS call created the key. On any error the key is re-read: a value carrying our token means we
  // won; any other value means someone else holds it; no value means a real failure (rethrown, never "assume won").
  setIfAbsent: async (key, value, ttlS) => {
    const token = value.token ?? randomUUID();
    try {
      await k.set(key, { ...value, token }, { keyPolicy: 'FAIL_IF_EXISTS', ...ttlOf(ttlS) });
      return true;
    } catch (e) {
      const cur = await k.get(key);
      if (cur !== undefined && cur !== null) return cur.token === token;
      throw e;
    }
  },
  getSecret: async (key) => (await k.getSecret(key)) ?? null,
  setSecretIfAbsent: async (key, value) => {
    try {
      await k.setSecret(key, value, { keyPolicy: 'FAIL_IF_EXISTS' });
    } catch (e) {
      if (!(await k.getSecret(key))) throw e;
    }
  },
});
