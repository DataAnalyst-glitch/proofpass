// Storage for counsellor hand checks (Phase 3). KVS is injected. One record per source; no personal data (D-009).
import { handKey, handVerifiedView, buildHandRecord, ruleVersionHash, quotesToCheck, handVerifiedOutput, HAND_RESULTS } from '../domain/hand-verify.js';

const readOne = async (kvs, sourceId) => {
  try {
    return (await kvs.get(handKey(sourceId))) ?? null;
  } catch {
    return null;
  }
};

// { [sourceId]: stored record } for every source of the pack (a failed read is "no record", never an error).
export const loadHandRecords = async (kvs, pack) => Object.fromEntries(await Promise.all(pack.sources.map(async (s) => [s.sourceId, await readOne(kvs, s.sourceId)])));

// Per-source view map used by the Desk and the agent output.
export const handViews = (records, { pack, now }) => Object.fromEntries(pack.sources.map((s) => [s.sourceId, handVerifiedView(records?.[s.sourceId] ?? null, { pack, sourceId: s.sourceId, now })]));

// What the "Record my check" dialog needs: the wording to look for and the hash it was shown with.
export const handCheckInfo = (pack, sourceId) => ({ sourceId, ruleVersionHash: ruleVersionHash(pack, sourceId), quotes: quotesToCheck(pack, sourceId).map((q) => ({ title: q.title, quote: q.quote })) });

// payload: { sourceId, result, ruleVersionHash }
export const recordHandCheck = async ({ pack, payload, kvs, now, log = () => {} }) => {
  const source = pack.sources.find((s) => s.sourceId === payload?.sourceId);
  if (!source) return { error: 'Unknown source.', code: 'invalid' };
  if (!HAND_RESULTS.includes(payload.result)) return { error: 'Choose whether the quote is present or not present on the page.', code: 'invalid' };
  if (payload.ruleVersionHash !== ruleVersionHash(pack, source.sourceId)) return { error: 'The rule wording changed while this window was open. Close it and open it again.', code: 'rule_changed' };
  const record = buildHandRecord({ pack, sourceId: source.sourceId, result: payload.result, now: now() });
  await kvs.set(handKey(source.sourceId), record);
  log(`recordHandCheck source=${source.sourceId} result=${record.result}`);
  return { ok: true, lastHandVerified: handVerifiedOutput(handVerifiedView(record, { pack, sourceId: source.sourceId, now: now() })) };
};

export const clearHandCheck = async ({ pack, payload, kvs, log = () => {} }) => {
  if (!pack.sources.some((s) => s.sourceId === payload?.sourceId)) return { error: 'Unknown source.', code: 'invalid' };
  await kvs.delete(handKey(payload.sourceId));
  log(`clearHandCheck source=${payload.sourceId}`);
  return { ok: true };
};
