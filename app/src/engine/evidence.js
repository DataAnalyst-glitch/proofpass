// Evidence state per rule version. Pure, generic.
// States:
//   quote_present  - the quote is in the checked text and the page fingerprint equals the pack snapshot
//   source_changed - the quote is still present, but the page changed elsewhere since the snapshot
//   quote_missing  - the page was read, but the quote is no longer in it (rule text may have changed)
//   check_failed   - the page could not be read (network error, non-200, blocked/challenge, empty)
// Archived versions point at an immutable ARCHIVED SNAPSHOT whose quote was machine-verified when the
// pack was built (tools/build-pack.mjs fails otherwise); they are not re-fetched at runtime.
import { containsQuote } from './text.js';

export const EVIDENCE_STATES = Object.freeze(['quote_present', 'source_changed', 'quote_missing', 'check_failed']);
export const CONFIRMING_STATES = Object.freeze(['quote_present', 'source_changed']);

// check := { sourceId, ok, httpStatus, blocked, text, sha256, checkedAt, error } (one per live source)
export const evidenceState = ({ version, snapshot, check }) => {
  const base = { versionId: version.versionId, snapshotId: version.evidence.snapshotId, quoteHash: version.evidence.quoteHash };
  if (version.status === 'archived') {
    return { ...base, state: 'quote_present', basis: 'archived-snapshot', checkedAt: version.evidence.capturedAt };
  }
  if (!check || !check.ok || check.blocked || typeof check.text !== 'string' || check.text.length === 0) {
    return { ...base, state: 'check_failed', basis: 'live-check', checkedAt: check?.checkedAt ?? null, reason: check?.error ?? (check ? 'unreadable page' : 'not checked') };
  }
  if (!containsQuote(check.text, version.evidence.quote)) {
    return { ...base, state: 'quote_missing', basis: 'live-check', checkedAt: check.checkedAt ?? null };
  }
  const changed = !snapshot || check.sha256 !== snapshot.sha256;
  return { ...base, state: changed ? 'source_changed' : 'quote_present', basis: 'live-check', checkedAt: check.checkedAt ?? null };
};

// All versions of all rules in a pack. checksBySource: { [sourceId]: check }.
export const evaluatePackEvidence = (pack, checksBySource) => {
  const snapshots = new Map((pack.snapshots ?? []).map((s) => [s.snapshotId, s]));
  const out = {};
  for (const rule of pack.rules) {
    out[rule.ruleId] = rule.versions.map((version) =>
      evidenceState({ version, snapshot: snapshots.get(version.evidence.snapshotId), check: checksBySource?.[rule.sourceId] }));
  }
  return out;
};
