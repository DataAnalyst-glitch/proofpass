// Pack validator. Pure, generic. A pack is DATA (JSON): sources, snapshots, case schema, rules.
// The engine never contains jurisdiction-specific code; everything specific lives in the pack.
import { validateCondition, factsUsed, isLeaf } from './conditions.js';
import { validateFactSchema } from './case.js';
import { validatePackUniversities } from './universities.js';
import { sha256Hex, normaliseText } from './text.js';

export const RULE_STATUSES = Object.freeze(['verified', 'needs_counsellor_confirmation']);
export const VERSION_STATUSES = Object.freeze(['archived', 'live']);
export const SEVERITIES = Object.freeze(['high', 'medium', 'low']);
export const EVIDENCE_LABELS = Object.freeze(['OFFICIAL SOURCE', 'ARCHIVED SNAPSHOT', 'SIMULATED CHANGE']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;

export const quoteHash = (quote) => sha256Hex(normaliseText(quote));

const isHttps = (u) => {
  try { return new URL(u).protocol === 'https:'; } catch { return false; }
};

const leaves = (node) => (isLeaf(node) ? [node] : (node.all ?? node.any ?? []).flatMap(leaves));

const checkLeafAgainstSchema = (leaf, facts, path) => {
  const def = facts[leaf.fact];
  if (!def) return [`${path}: fact ${leaf.fact} is not in caseSchema`];
  const values = Array.isArray(leaf.value) ? leaf.value : [leaf.value];
  if (def.type === 'enum') {
    const bad = values.filter((v) => !def.values.includes(v) || v === 'unknown');
    return bad.length ? [`${path}: value ${JSON.stringify(bad)} not a known (non-unknown) value of ${leaf.fact}`] : [];
  }
  if (def.type === 'boolean') return values.every((v) => typeof v === 'boolean') ? [] : [`${path}: ${leaf.fact} is boolean`];
  if (def.type === 'month') return values.every((v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)) ? [] : [`${path}: ${leaf.fact} needs YYYY-MM`];
  return [];
};

const validateEvidence = (ev, path, snapshotsById) => {
  const errors = [];
  if (!ev || typeof ev !== 'object') return [`${path}: required`];
  const snap = snapshotsById.get(ev.snapshotId);
  if (!snap) errors.push(`${path}.snapshotId: unknown snapshot ${ev.snapshotId}`);
  if (!isHttps(ev.url)) errors.push(`${path}.url: https URL required`);
  if (snap && ev.url !== snap.url) errors.push(`${path}.url: must equal snapshot url`);
  if (typeof ev.quote !== 'string' || normaliseText(ev.quote).length < 20) errors.push(`${path}.quote: at least 20 characters`);
  else if (ev.quoteHash !== quoteHash(ev.quote)) errors.push(`${path}.quoteHash: does not match quote`);
  if (typeof ev.capturedAt !== 'string' || Number.isNaN(Date.parse(ev.capturedAt))) errors.push(`${path}.capturedAt: ISO time required`);
  if (!EVIDENCE_LABELS.includes(ev.label)) errors.push(`${path}.label: one of ${EVIDENCE_LABELS.join('|')}`);
  if (snap && ev.label !== snap.label) errors.push(`${path}.label: must equal snapshot label`);
  return errors;
};

export const validatePack = (pack) => {
  const errors = [];
  if (!pack || typeof pack !== 'object') return ['pack: must be an object'];
  if (!ID.test(pack.packId ?? '')) errors.push('packId: required id');
  if (typeof pack.packVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(pack.packVersion)) errors.push('packVersion: semver required');
  errors.push(...validateFactSchema(pack.caseSchema));
  errors.push(...validatePackUniversities(pack.universities));
  const facts = pack.caseSchema?.facts ?? {};

  const sourceIds = new Set();
  for (const [i, s] of (pack.sources ?? []).entries()) {
    if (!ID.test(s.sourceId ?? '') || sourceIds.has(s.sourceId)) errors.push(`sources[${i}].sourceId: unique id required`);
    sourceIds.add(s.sourceId);
    if (!isHttps(s.url)) errors.push(`sources[${i}].url: https required`);
    if (!Array.isArray(pack.allowedHosts) || !pack.allowedHosts.includes(new URL(s.url).host)) errors.push(`sources[${i}].url: host not in allowedHosts`);
  }
  if (sourceIds.size === 0) errors.push('sources: at least one source required');

  const snapshotsById = new Map();
  for (const [i, s] of (pack.snapshots ?? []).entries()) {
    if (!ID.test(s.snapshotId ?? '') || snapshotsById.has(s.snapshotId)) errors.push(`snapshots[${i}].snapshotId: unique id required`);
    if (!sourceIds.has(s.sourceId)) errors.push(`snapshots[${i}].sourceId: unknown source`);
    if (!/^[0-9a-f]{64}$/.test(s.sha256 ?? '')) errors.push(`snapshots[${i}].sha256: hex sha256 required`);
    if (!EVIDENCE_LABELS.includes(s.label)) errors.push(`snapshots[${i}].label: invalid`);
    if (s.label === 'ARCHIVED SNAPSHOT' && (typeof s.archivedAt !== 'string' || Number.isNaN(Date.parse(s.archivedAt)))) {
      errors.push(`snapshots[${i}].archivedAt: ISO time required for an ARCHIVED SNAPSHOT (when the page was archived)`);
    }
    snapshotsById.set(s.snapshotId, s);
  }

  for (const [i, n] of (pack.reviewNotes ?? []).entries()) {
    errors.push(...validateEvidence(n.evidence, `reviewNotes[${i}].evidence`, snapshotsById));
  }

  const ruleIds = new Set();
  for (const [i, r] of (pack.rules ?? []).entries()) {
    const p = `rules[${i}]`;
    if (!ID.test(r.ruleId ?? '') || ruleIds.has(r.ruleId)) errors.push(`${p}.ruleId: unique id required`);
    ruleIds.add(r.ruleId);
    if (typeof r.title !== 'string' || !r.title) errors.push(`${p}.title: required`);
    if (!sourceIds.has(r.sourceId)) errors.push(`${p}.sourceId: unknown source`);
    if (!RULE_STATUSES.includes(r.status)) errors.push(`${p}.status: one of ${RULE_STATUSES.join('|')}`);
    if (!SEVERITIES.includes(r.severity)) errors.push(`${p}.severity: one of ${SEVERITIES.join('|')}`);
    if (r.status === 'needs_counsellor_confirmation' && !r.confirmationReason) errors.push(`${p}.confirmationReason: required for needs_counsellor_confirmation`);
    const condErrors = validateCondition(r.appliesWhen, `${p}.appliesWhen`);
    errors.push(...condErrors);
    if (condErrors.length === 0) leaves(r.appliesWhen).forEach((leaf, j) => errors.push(...checkLeafAgainstSchema(leaf, facts, `${p}.appliesWhen leaf ${j}`)));
    if (!Array.isArray(r.checklistImpacts)) errors.push(`${p}.checklistImpacts: array required`);
    else r.checklistImpacts.forEach((c, j) => { if (!ID.test(c?.itemId ?? '') || typeof c?.text !== 'string') errors.push(`${p}.checklistImpacts[${j}]: itemId + text required`); });
    const versions = Array.isArray(r.versions) ? r.versions : [];
    if (versions.length === 0) errors.push(`${p}.versions: at least one`);
    const vIds = new Set();
    for (const [j, v] of versions.entries()) {
      const vp = `${p}.versions[${j}]`;
      if (!ID.test(v.versionId ?? '') || vIds.has(v.versionId)) errors.push(`${vp}.versionId: unique id required`);
      vIds.add(v.versionId);
      if (!VERSION_STATUSES.includes(v.status)) errors.push(`${vp}.status: archived|live`);
      if (v.effectiveFrom !== null && !DATE.test(v.effectiveFrom ?? '')) errors.push(`${vp}.effectiveFrom: YYYY-MM-DD or null`);
      errors.push(...validateEvidence(v.evidence, `${vp}.evidence`, snapshotsById));
      const snap = snapshotsById.get(v.evidence?.snapshotId);
      if (snap && snap.sourceId !== r.sourceId) errors.push(`${vp}.evidence: snapshot is for another source`);
      if (v.status === 'archived' && snap && snap.label !== 'ARCHIVED SNAPSHOT') errors.push(`${vp}: archived version needs ARCHIVED SNAPSHOT evidence`);
      if (v.status === 'live' && snap && snap.label === 'ARCHIVED SNAPSHOT') errors.push(`${vp}: live version cannot use ARCHIVED SNAPSHOT evidence`);
    }
    if (versions.filter((v) => v.status === 'live').length > 1) errors.push(`${p}.versions: at most one live version`);
    if (Array.isArray(r.corroboration)) r.corroboration.forEach((ev, j) => errors.push(...validateEvidence(ev, `${p}.corroboration[${j}]`, snapshotsById)));
  }
  if (ruleIds.size === 0) errors.push('rules: at least one rule required');

  // Evidence checklist (optional): items backed by a LIVE official quote from a pack source.
  if (pack.checklist !== undefined) {
    if (!Array.isArray(pack.checklist)) errors.push('checklist: array required');
    else {
      const itemIds = new Set();
      for (const [i, c] of pack.checklist.entries()) {
        const p = `checklist[${i}]`;
        if (!ID.test(c?.itemId ?? '') || itemIds.has(c.itemId)) errors.push(`${p}.itemId: unique id required`);
        itemIds.add(c?.itemId);
        if (typeof c?.title !== 'string' || !c.title) errors.push(`${p}.title: required`);
        if (!sourceIds.has(c?.sourceId)) errors.push(`${p}.sourceId: unknown source`);
        errors.push(...validateEvidence(c?.evidence, `${p}.evidence`, snapshotsById));
        const snap = snapshotsById.get(c?.evidence?.snapshotId);
        if (snap && snap.sourceId !== c.sourceId) errors.push(`${p}.evidence: snapshot is for another source`);
        if (snap && snap.label === 'ARCHIVED SNAPSHOT') errors.push(`${p}.evidence: must be a live official source`);
      }
    }
  }

  // Legacy fact migrations (optional): every target must be a nullable/known fact value.
  for (const [oldName, def] of Object.entries(pack.caseSchema?.legacyFacts ?? {})) {
    if (Object.hasOwn(facts, oldName)) errors.push(`caseSchema.legacyFacts.${oldName}: still a current fact`);
    for (const [from, targets] of Object.entries(def?.map ?? {})) {
      for (const [k, v] of Object.entries(targets ?? {})) {
        const fd = facts[k];
        const ok = fd && (fd.type === 'enum' ? fd.values.includes(v) : v === null ? fd.nullable : fd.type === 'boolean' ? typeof v === 'boolean' : typeof v === 'string');
        if (!ok) errors.push(`caseSchema.legacyFacts.${oldName}.map.${from}.${k}: not a valid value of a current fact`);
      }
    }
  }
  // Student update templates (optional): deterministic, plain-language, one topic line per rule.
  if (pack.studentUpdate !== undefined) errors.push(...validateStudentUpdate(pack));
  return errors;
};

export const STUDENT_DISCLAIMER = 'This is an update from your counsellor, not a visa decision.';
const VARIANT_FIELDS = ['language', 'title', 'intro', 'reviewedHeading', 'nothingReviewed', 'checklistHeading', 'nextStep', 'sourcesHeading'];
const shortText = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 300;
const validateStudentUpdate = (pack) => {
  const su = pack.studentUpdate;
  const errors = [];
  if (!su || typeof su !== 'object') return ['studentUpdate: object required'];
  if (su.disclaimer !== STUDENT_DISCLAIMER) errors.push(`studentUpdate.disclaimer: must be exactly "${STUDENT_DISCLAIMER}"`);
  for (const v of ['english', 'simple']) {
    const t = su.variants?.[v];
    for (const f of VARIANT_FIELDS) if (!shortText(t?.[f])) errors.push(`studentUpdate.variants.${v}.${f}: text required (max 300)`);
    if (t && !t.intro?.includes('{requestKey}')) errors.push(`studentUpdate.variants.${v}.intro: must contain {requestKey}`);
  }
  for (const r of pack.rules ?? []) {
    for (const v of ['english', 'simple']) if (!shortText(su.topics?.[r.ruleId]?.[v])) errors.push(`studentUpdate.topics.${r.ruleId}.${v}: text required`);
  }
  for (const st of ['collected', 'verified_by_counsellor', 're_verify']) {
    for (const v of ['english', 'simple']) if (!shortText(su.checklistStatus?.[st]?.[v])) errors.push(`studentUpdate.checklistStatus.${st}.${v}: text required`);
  }
  return errors;
};

export const allEvidence = (pack) => [
  ...(pack.reviewNotes ?? []).map((n) => ({ where: `reviewNote ${n.noteId}`, ...n.evidence })),
  ...(pack.rules ?? []).flatMap((r) => [
    ...r.versions.map((v) => ({ where: `${r.ruleId}/${v.versionId}`, ...v.evidence })),
    ...(r.corroboration ?? []).map((ev, j) => ({ where: `${r.ruleId}/corroboration[${j}]`, ...ev })),
  ]),
  ...(pack.checklist ?? []).map((c) => ({ where: `checklist ${c.itemId}`, ...c.evidence })),
];

export const ruleFacts = (rule) => factsUsed(rule.appliesWhen);
