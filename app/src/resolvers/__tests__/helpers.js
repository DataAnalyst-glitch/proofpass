// Shared test helpers (not a test file). Real stored official snapshot text, served as HTML.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pack from '../../packs/au-500.pack.js';
import { CASE_PROPERTY } from '../impact-core.js';

export { pack };
export const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const samples = JSON.parse(readFileSync(path.join(appDir, 'packs', 'au-500.sample-cases.json'), 'utf8'));
export const snapshotText = (id) => readFileSync(path.join(appDir, 'packs', 'evidence', `${id}.txt`), 'utf8');
export const pageFor = (text) => `<html><body><main>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</main></body></html>`;
export const PAGES = { [pack.sources[0].url]: pageFor(snapshotText('AU500-S1-live')), [pack.sources[1].url]: pageFor(snapshotText('AU500-S2-live')) };

export const memKvs = () => {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : undefined), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); },
    // atomic in a single-threaded test: check and write happen in the same tick
    setIfAbsent: async (k, v) => { if (m.has(k)) return false; m.set(k, structuredClone(v)); return true; },
    secrets: new Map(),
    async getSecret(k) { return this.secrets.get(k) ?? null; },
    async setSecretIfAbsent(k, v) { if (!this.secrets.has(k)) this.secrets.set(k, v); } };
};

// Controllable clock: now() returns the current ISO time; advance(ms) moves it.
export const clock = (start = '2026-12-08T03:00:00.000Z') => {
  let t = Date.parse(start);
  const now = () => new Date(t).toISOString();
  now.advance = (ms) => { t += ms; };
  now.set = (iso) => { t = Date.parse(iso); };
  return now;
};

export const fetchCounter = (impl) => {
  const calls = [];
  const fn = async (url) => { calls.push(url); return impl(url); };
  fn.calls = calls;
  return fn;
};
export const okFetch = () => fetchCounter(async (url) => ({ ok: true, status: 200, html: PAGES[url], blocked: false }));
export const blockedFetch = () => fetchCounter(async () => ({ ok: false, status: 403, html: '<html>Access Denied</html>', blocked: true }));
// S1 (student-500) blocked by the site (403), every other source readable: the R1 situation (D-042).
export const s1BlockedS2Ok = () => {
  const ok = okFetch();
  const s1 = pack.sources.find((s) => s.sourceId === 'AU500-S1').url;
  return fetchCounter(async (url) => (url === s1 ? { ok: false, status: 403, html: 'Access Denied', blocked: true } : ok(url)));
};
export const timeoutFetch = () => fetchCounter(async () => { throw new Error('timeout after 15000 ms'); });

export const searchResponse = (cases) => ({
  issues: cases.map((c) => ({ key: c.requestKey, fields: { summary: 'SAMPLE DATA – secret summary' }, properties: { ...(c.facts ? { [CASE_PROPERTY]: c.facts } : {}), ...(c.receipts ? { 'proofpass.receipts': c.receipts } : {}), ...(c.studentUpdates ? { 'proofpass.studentUpdates': c.studentUpdates } : {}) } })),
});

export const HOURS = 60 * 60 * 1000;
