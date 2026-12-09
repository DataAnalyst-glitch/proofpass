import { randomUUID } from 'node:crypto';
// Official-source live check with D-019 resilience. No Forge imports (fetch, KVS, clock injected).
// - Per-source cooldown (6 h from the last attempt, success or failure). Checked before any fetch.
// - One attempt per source per run. Never retried in a loop. Never bypasses a block.
// - On failure (403/challenge/timeout/...) the LAST CONFIRMED result is kept; only lastAttempt changes.
// - On success: RuleVersion records + ChangeEvents (public pack data) and the source state are updated.
// - KVS holds public data only (D-009/D-014): source states, rule versions, change events.
import { evaluatePackEvidence, detectChanges, mergeChangeEvent, ruleVersionRecords, containsQuote, changeIdFor } from '../engine/index.js';
import { checkSource } from './impact-core.js';
import { cooldownState, COOLDOWN_MS } from '../domain/guard.js';
import { BUILD_TIME_BASIS } from '../domain/build-time.js';

export const APP_VERSION = '0.6.0';
// Honest User-Agent (D-019): identifies ProofPass and a contact address; never impersonates a browser.
export const USER_AGENT = `ProofPass/${APP_VERSION} (+https://gist.github.com/DataAnalyst-glitch/92d4c64bfb10e1a5a3ff665c35761568)`;

export const sourceStateKey = (packId, sourceId) => `srcstate:${packId}:${sourceId}`;
export const changeKvsKey = (changeId) => `change:${changeId}`;

// Plain reason for a failed attempt (shown as "live check failed (<reason>)").
export const failureReason = (check) => {
  if (check.ok) return null;
  if (check.blocked) return `blocked by the site${check.httpStatus ? `, HTTP ${check.httpStatus}` : ''}`;
  if (Number.isInteger(check.httpStatus) && check.httpStatus !== 200) return `HTTP ${check.httpStatus}`;
  if (/timeout/i.test(check.error ?? '')) return 'timeout';
  if (check.httpStatus === null) return 'could not reach the site';
  return 'page could not be read';
};

// Pure: next source state after one attempt.
export const nextSourceState = ({ prev, check, pack, source }) => {
  const base = {
    packId: pack.packId,
    sourceId: source.sourceId,
    url: source.url,
    lastAttemptAt: check.checkedAt,
    lastAttempt: { ok: check.ok, httpStatus: check.httpStatus ?? null, blocked: Boolean(check.blocked), reason: failureReason(check) },
  };
  if (!check.ok) {
    return {
      ...base,
      lastConfirmedAt: prev?.lastConfirmedAt ?? null,
      lastConfirmedSha256: prev?.lastConfirmedSha256 ?? null,
      fingerprintChangedAt: prev?.fingerprintChangedAt ?? null,
      itemStates: prev?.itemStates ?? {},
      ...(prev?.derivedFromChanges && prev?.lastConfirmedAt ? { derivedFromChanges: true } : {}),
    };
  }
  const itemStates = {};
  for (const item of (pack.checklist ?? []).filter((i) => i.sourceId === source.sourceId)) {
    itemStates[item.itemId] = containsQuote(check.text, item.evidence.quote) ? 'quote_present' : 'quote_missing';
  }
  const changed = Boolean(prev?.lastConfirmedSha256) && prev.lastConfirmedSha256 !== check.sha256;
  return {
    ...base,
    lastConfirmedAt: check.checkedAt,
    lastConfirmedSha256: check.sha256,
    fingerprintChangedAt: changed ? check.checkedAt : prev?.fingerprintChangedAt ?? null,
    itemStates,
  };
};

// deps: { pack, fetchPage, allowedHost, kvs, now, log, trigger: 'manual'|'scheduled', cooldownMs? }
export const claimKey = (packId, sourceId) => `srcclaim:${packId}:${sourceId}`;

export const runLiveCheck = async ({ pack, fetchPage, allowedHost, kvs, now, log = () => {}, trigger = 'manual', cooldownMs = COOLDOWN_MS }) => {
  const results = [];
  const okChecks = {};
  const { sourceStates: known } = await loadEngineState({ pack, kvs }); // includes the Part 1 migration
  for (const source of pack.sources) {
    const key = sourceStateKey(pack.packId, source.sourceId);
    const prev = known[source.sourceId] ?? null;
    const cd = cooldownState(prev, now(), cooldownMs);
    if (cd.inCooldown) {
      results.push({ sourceId: source.sourceId, skipped: 'cooldown', nextAllowedAt: cd.nextAllowedAt });
      continue;
    }
    // Claim the attempt BEFORE fetching so simultaneous runs (two "Check now" presses, or a press during the
    // daily trigger) fetch each source at most once per cooldown. Last writer of the claim wins; others skip.
    const ckey = claimKey(pack.packId, source.sourceId);
    const held = cooldownState({ lastAttemptAt: (await kvs.get(ckey))?.at }, now(), cooldownMs);
    const claimId = randomUUID();
    if (!held.inCooldown) await kvs.set(ckey, { claimId, at: now() });
    if (held.inCooldown || (await kvs.get(ckey))?.claimId !== claimId) {
      results.push({ sourceId: source.sourceId, skipped: 'cooldown', nextAllowedAt: held.nextAllowedAt ?? cooldownState({ lastAttemptAt: now() }, now(), cooldownMs).nextAllowedAt });
      continue;
    }
    const check = await checkSource(source, { fetchPage, allowedHost, now });
    await kvs.set(key, nextSourceState({ prev, check, pack, source }));
    if (check.ok) okChecks[source.sourceId] = check;
    results.push({ sourceId: source.sourceId, ok: check.ok, httpStatus: check.httpStatus ?? null, reason: failureReason(check) });
  }

  // Evidence only for sources that were read successfully in THIS run; others keep their last confirmed records.
  let confirmed = 0;
  let wordingMissing = 0;
  if (Object.keys(okChecks).length) {
    const okSourceIds = new Set(Object.keys(okChecks));
    const evidenceAll = evaluatePackEvidence(pack, okChecks);
    const evidenceByRule = Object.fromEntries(Object.entries(evidenceAll).filter(([ruleId]) => okSourceIds.has(pack.rules.find((r) => r.ruleId === ruleId).sourceId)));
    const scoped = { ...pack, rules: pack.rules.filter((r) => okSourceIds.has(r.sourceId)) };
    for (const { key, record } of ruleVersionRecords({ pack: scoped, evidenceByRule })) await kvs.set(key, record);
    const detectedAt = now();
    const { changes, unconfirmed } = detectChanges({ pack: scoped, evidenceByRule, detectedAt });
    for (const change of changes) {
      const merged = mergeChangeEvent(await kvs.get(changeKvsKey(change.changeId)), change);
      await kvs.set(changeKvsKey(change.changeId), { ...merged, lastEvidenceState: change.evidenceState, lastCheckedAt: detectedAt });
      confirmed += 1;
    }
    // The live wording of a known change is no longer on the page: keep the last confirmed event, flag it.
    for (const u of unconfirmed.filter((x) => x.evidenceState === 'quote_missing')) {
      const rule = scoped.rules.find((r) => r.ruleId === u.ruleId);
      const from = rule.versions.filter((v) => v.status === 'archived').at(-1);
      const id = changeIdFor(pack.packId, rule.ruleId, from.versionId, u.toVersion);
      const existing = await kvs.get(changeKvsKey(id));
      if (existing) await kvs.set(changeKvsKey(id), { ...existing, lastEvidenceState: 'quote_missing', lastCheckedAt: detectedAt });
      wordingMissing += 1;
    }
  }
  const attempted = results.filter((r) => !r.skipped);
  log(`liveCheck trigger=${trigger} pack=${pack.packId} attempted=${attempted.length} ok=${attempted.filter((r) => r.ok).length} failed=${attempted.filter((r) => !r.ok).length} cooldown=${results.length - attempted.length} confirmedChanges=${confirmed} wordingMissing=${wordingMissing}`);
  return { trigger, results, attempted: attempted.length, confirmedChanges: confirmed };
};

// Read side (no fetch). The active change ids are derived from the pack, so no KVS query is needed.
export const loadEngineState = async ({ pack, kvs }) => {
  const changes = [];
  for (const rule of pack.rules) {
    const live = rule.versions.find((v) => v.status === 'live');
    const from = rule.versions.filter((v) => v.status === 'archived').at(-1);
    if (!live || !from || live.evidence.quoteHash === from.evidence.quoteHash) continue;
    const c = await kvs.get(changeKvsKey(changeIdFor(pack.packId, rule.ruleId, from.versionId, live.versionId)));
    if (c && c.lastConfirmedAt) changes.push(c);
  }
  const sourceStates = {};
  const buildTime = {}; // sourceId -> capture date, for rules served from the build-time capture (R1 fallback, D-042)
  for (const s of pack.sources) {
    const st = await kvs.get(sourceStateKey(pack.packId, s.sourceId));
    // Migration: before D-019 only ChangeEvents recorded confirmation times (Phase 1 Part 1 impact check).
    const times = changes.filter((c) => pack.rules.find((r) => r.ruleId === c.ruleId)?.sourceId === s.sourceId).map((c) => c.lastConfirmedAt).sort();
    if (st && !st.lastConfirmedAt && times.length) sourceStates[s.sourceId] = { ...st, lastConfirmedAt: times.at(-1), derivedFromChanges: true };
    else if (st) sourceStates[s.sourceId] = st;
    else {
      sourceStates[s.sourceId] = {
        packId: pack.packId, sourceId: s.sourceId, url: s.url, lastAttemptAt: null, lastAttempt: null,
        lastConfirmedAt: times.at(-1) ?? null, lastConfirmedSha256: null, fingerprintChangedAt: null, itemStates: {},
        derivedFromChanges: times.length > 0,
      };
    }
  }
  // R1 fallback: a source whose live check is blocked/failed and that has NEVER been confirmed live uses the pack's own
  // evidence, labelled "build-time capture". Never for a source that was read live or has an earlier confirmation.
  for (const rule of pack.rules) {
    const st = sourceStates[rule.sourceId];
    if (!st || st.lastConfirmedAt || !st.lastAttempt || st.lastAttempt.ok) continue;
    if (changes.some((c) => c.ruleId === rule.ruleId)) continue;
    const { changes: made } = detectChanges({
      pack: { ...pack, rules: [rule] }, detectedAt: null,
      evidenceByRule: { [rule.ruleId]: rule.versions.map((v) => ({ versionId: v.versionId, state: 'quote_present' })) },
    });
    for (const c of made) {
      const capturedAt = c.evidence.to.capturedAt;
      changes.push({ ...c, lastConfirmedAt: null, lastEvidenceState: 'build_time_capture', basis: BUILD_TIME_BASIS, buildTimeCapturedAt: capturedAt });
      buildTime[rule.sourceId] = !buildTime[rule.sourceId] || capturedAt > buildTime[rule.sourceId] ? capturedAt : buildTime[rule.sourceId];
    }
  }
  for (const [id, at] of Object.entries(buildTime)) sourceStates[id] = { ...sourceStates[id], buildTimeCapturedAt: at };
  return { changes, sourceStates };
};
