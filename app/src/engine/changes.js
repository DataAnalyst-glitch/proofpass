// Change detection: archived version vs live version of each rule. Pure, generic, deterministic.
// A ChangeEvent is produced only when the live quote is CONFIRMED on the live page
// (evidence state quote_present or source_changed). Otherwise the rule is reported as
// unconfirmed with the reason, never as a change.
// Records contain only public pack data (rule ids, quotes, URLs, hashes): no personal data (D-009).
import { sha256Hex } from './text.js';
import { CONFIRMING_STATES } from './evidence.js';

export const CHANGE_LABEL = 'ARCHIVED SNAPSHOT vs OFFICIAL SOURCE';

export const changeIdFor = (packId, ruleId, fromVersion, toVersion) =>
  `chg-${sha256Hex(`${packId}|${ruleId}|${fromVersion}|${toVersion}`).slice(0, 16)}`;

const evidenceLink = (v, snapshots) => ({
  versionId: v.versionId,
  url: v.evidence.url,
  label: v.evidence.label,
  capturedAt: v.evidence.capturedAt,
  archivedAt: snapshots.get(v.evidence.snapshotId)?.archivedAt ?? null,
  quote: v.evidence.quote,
  quoteHash: v.evidence.quoteHash,
});

const latest = (versions) =>
  [...versions].sort((a, b) => String(a.effectiveFrom ?? a.evidence.capturedAt).localeCompare(String(b.effectiveFrom ?? b.evidence.capturedAt))).at(-1);

// evidenceByRule: output of evaluatePackEvidence. Returns { changes[], unconfirmed[] }.
export const detectChanges = ({ pack, evidenceByRule, detectedAt }) => {
  const changes = [];
  const unconfirmed = [];
  const snapshots = new Map((pack.snapshots ?? []).map((s) => [s.snapshotId, s]));
  for (const rule of pack.rules) {
    const archived = rule.versions.filter((v) => v.status === 'archived');
    const live = rule.versions.find((v) => v.status === 'live');
    if (!live || archived.length === 0) continue;
    const from = latest(archived);
    if (from.evidence.quoteHash === live.evidence.quoteHash) continue;
    const state = (evidenceByRule?.[rule.ruleId] ?? []).find((e) => e.versionId === live.versionId);
    if (!state || !CONFIRMING_STATES.includes(state.state)) {
      unconfirmed.push({ ruleId: rule.ruleId, toVersion: live.versionId, evidenceState: state?.state ?? 'check_failed', reason: state?.reason ?? null });
      continue;
    }
    changes.push({
      changeId: changeIdFor(pack.packId, rule.ruleId, from.versionId, live.versionId),
      packId: pack.packId,
      packVersion: pack.packVersion,
      ruleId: rule.ruleId,
      ruleTitle: rule.title,
      ruleStatus: rule.status,
      severity: rule.severity,
      fromVersion: from.versionId,
      toVersion: live.versionId,
      effectiveFrom: live.effectiveFrom,
      detectedAt,
      lastConfirmedAt: detectedAt,
      evidenceState: state.state,
      evidence: { from: evidenceLink(from, snapshots), to: evidenceLink(live, snapshots) },
      label: CHANGE_LABEL,
    });
  }
  return { changes, unconfirmed };
};

// Idempotent persistence helper: keep the first detectedAt, refresh confirmation fields.
export const mergeChangeEvent = (existing, incoming) =>
  existing && existing.changeId === incoming.changeId
    ? { ...incoming, detectedAt: existing.detectedAt, lastConfirmedAt: incoming.detectedAt }
    : incoming;

// RuleVersion records (append-only by key packId:ruleId:versionId; content is immutable pack data,
// lastEvidenceState/lastCheckedAt are refreshed).
export const ruleVersionRecords = ({ pack, evidenceByRule }) =>
  pack.rules.flatMap((rule) =>
    rule.versions.map((v) => {
      const ev = (evidenceByRule?.[rule.ruleId] ?? []).find((e) => e.versionId === v.versionId);
      return {
        key: `rulever:${pack.packId}:${rule.ruleId}:${v.versionId}`,
        record: {
          packId: pack.packId,
          packVersion: pack.packVersion,
          ruleId: rule.ruleId,
          versionId: v.versionId,
          status: v.status,
          effectiveFrom: v.effectiveFrom,
          sourceUrl: v.evidence.url,
          label: v.evidence.label,
          capturedAt: v.evidence.capturedAt,
          quoteHash: v.evidence.quoteHash,
          lastEvidenceState: ev?.state ?? null,
          lastCheckedAt: ev?.checkedAt ?? null,
        },
      };
    }));
