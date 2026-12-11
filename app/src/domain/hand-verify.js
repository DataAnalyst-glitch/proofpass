// Counsellor hand verification ("Record my check", Phase 3, D-050). Home Affairs answers 403 to Forge egress and ProofPass
// never bypasses it, so a counsellor can open the official page herself, see the quoted wording and record that.
// This is a THIRD, separate field next to latestLiveCheck and lastConfirmed (D-039): it never becomes "live" and never
// changes those fields. The record holds NO name, NO accountId, NO personal data (D-009): sourceId, ruleVersionHash,
// time and result only. Pure: storage is injected elsewhere.
import { sha256Hex } from '../engine/text.js';

export const HAND_RESULTS = Object.freeze(['present', 'not_present']);
export const HAND_VALID_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
export const handKey = (sourceId) => `hand-check:${sourceId}`;
const day = (iso) => String(iso ?? '').slice(0, 10);

// The wording a counsellor is asked to look for: the quote of the CURRENT (latest) version of each rule on this source.
// Public pack data only.
export const quotesToCheck = (pack, sourceId) =>
  pack.rules
    .filter((r) => r.sourceId === sourceId)
    .map((r) => {
      const v = r.versions[r.versions.length - 1];
      return { ruleId: r.ruleId, title: r.title, versionId: v.versionId, quote: v.evidence?.quote ?? '', quoteHash: v.evidence?.quoteHash ?? '' };
    })
    .filter((q) => q.quote);

// Changes whenever a rule version or its quote changes, so an old record can no longer vouch for new wording.
export const ruleVersionHash = (pack, sourceId) =>
  sha256Hex(quotesToCheck(pack, sourceId).map((q) => `${q.ruleId}|${q.versionId}|${q.quoteHash}`).sort().join('\n')).slice(0, 16);

// record: stored { sourceId, ruleVersionHash, checkedAt, result } | null. Returns null when nothing was recorded.
export const handVerifiedView = (record, { pack, sourceId, now }) => {
  if (!record || record.sourceId !== sourceId || !HAND_RESULTS.includes(record.result) || Number.isNaN(Date.parse(record.checkedAt))) return null;
  const base = { result: record.result, checkedAt: record.checkedAt, ruleVersionHash: record.ruleVersionHash, manualCheck: true };
  if (record.ruleVersionHash !== ruleVersionHash(pack, sourceId)) return { ...base, state: 'invalidated' };
  if (Date.parse(now) - Date.parse(record.checkedAt) > HAND_VALID_DAYS * DAY_MS) return { ...base, state: 'expired' };
  return { ...base, state: 'valid' };
};

// Written by code, repeated verbatim by the agent. Always says "manual check"; "live" only appears negated.
export const handVerifiedSentence = (view) => {
  if (!view) return null;
  const d = day(view.checkedAt);
  if (view.state === 'invalidated') return 'An earlier manual check by a counsellor no longer applies, because the rule wording in ProofPass changed after it. This was a manual check, not an automated live check.';
  if (view.state === 'expired') return `A counsellor's manual check on ${d} is older than ${HAND_VALID_DAYS} days. It was a manual check, not an automated live check.`;
  return view.result === 'present'
    ? `Checked by a counsellor on ${d}. The quoted wording was present on the official page. This is a manual check, not an automated live check.`
    : `Checked by a counsellor on ${d}. The quoted wording was NOT found on the official page, so the rule text may have changed. This is a manual check, not an automated live check.`;
};

// What the Desk and the agent output show: a separate field, never merged into the live-check fields.
export const handVerifiedOutput = (view) =>
  view ? { state: view.state, result: view.result, checkedAt: view.checkedAt, manualCheck: true, validForDays: HAND_VALID_DAYS, sentence: handVerifiedSentence(view) } : null;

export const buildHandRecord = ({ pack, sourceId, result, now }) => ({ sourceId, ruleVersionHash: ruleVersionHash(pack, sourceId), checkedAt: now, result });
