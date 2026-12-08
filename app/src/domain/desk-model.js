// Today's Desk v1 model. Pure and deterministic: same inputs -> same output and order.
// Code decides (impact, checklist status, rank); the UI and the agent only display or explain it.
// Wording is review-only: never eligibility or outcome language.
import { runImpact, UNKNOWN, checklistView, sourceEvidenceEvents, describeCondition, factLabel, migrateLegacyFacts, validateCase } from '../engine/index.js';
import { cooldownState } from './guard.js';

export const REVIEW_STATE = 'awaiting_review'; // Phase 1: no review flow yet, every confirmed change awaits review.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthText = (m) => (m ? `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : null);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const keyNum = (k) => Number(String(k).split('-')[1]) || 0;

const cleanFacts = (pack, raw) => {
  if (!raw) return { facts: null, status: 'missing' };
  const v = validateCase(migrateLegacyFacts(raw, pack.caseSchema).value, { packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist ?? [] });
  return v.ok ? { facts: v.value, status: 'ok' } : { facts: null, status: 'invalid' };
};

const missingFactNames = (pack, facts) =>
  Object.keys(pack.caseSchema.facts).filter((f) => !facts || facts[f] === null || facts[f] === undefined || facts[f] === 'unknown');

const impactView = ({ pack, result, rule, change }) => ({
  ruleId: rule.ruleId,
  ruleTitle: rule.title,
  matched: result.matched,
  message: result.message,
  matchedConditions: (result.matchedConditions ?? []).map((c) => describeCondition(pack.caseSchema, c)),
  missingFacts: (result.missingFacts ?? []).map((f) => factLabel(pack.caseSchema, f)),
  needsCounsellorConfirmation: rule.status === 'needs_counsellor_confirmation',
  confirmationReason: rule.confirmationReason ?? null,
  reviewInstruction: rule.reviewInstruction ?? null,
  change: {
    changeId: change.changeId,
    effectiveFrom: change.effectiveFrom,
    lastConfirmedAt: change.lastConfirmedAt,
    reviewState: REVIEW_STATE,
    liveWordingMissing: change.lastEvidenceState === 'quote_missing',
  },
  evidence: {
    archived: { label: change.evidence.from.label, url: change.evidence.from.url, archivedAt: change.evidence.from.archivedAt, quote: change.evidence.from.quote },
    live: { label: change.evidence.to.label, url: change.evidence.to.url, effectiveFrom: change.effectiveFrom, quote: change.evidence.to.quote },
  },
});

// Lexicographic, deterministic: affected by unreviewed change > re_verify items > intake soonest > missing facts > key.
export const compareCases = (a, b) =>
  b.score.affected - a.score.affected ||
  b.score.reVerify - a.score.reVerify ||
  (a.score.intakeMonth ?? '9999-99').localeCompare(b.score.intakeMonth ?? '9999-99') ||
  b.score.missingFacts - a.score.missingFacts ||
  keyNum(a.requestKey) - keyNum(b.requestKey) || a.requestKey.localeCompare(b.requestKey);

const chipsFor = ({ score, unknownCount, needsConfirmation, factsStatus }) => {
  const chips = [];
  if (score.affected) chips.push({ kind: 'affected', text: `Affected by ${plural(score.affected, 'unreviewed rule change')}`, appearance: 'removed' });
  if (score.reVerify) chips.push({ kind: 're_verify', text: `${plural(score.reVerify, 'item')} to re-verify`, appearance: 'moved' });
  chips.push({ kind: 'intake', text: score.intakeMonth ? `Intake ${monthText(score.intakeMonth)}` : 'Intake not recorded', appearance: 'default' });
  if (factsStatus === 'missing') chips.push({ kind: 'missing', text: 'No case facts yet', appearance: 'inprogress' });
  else if (factsStatus === 'invalid') chips.push({ kind: 'missing', text: 'Case facts need correcting', appearance: 'inprogress' });
  else if (score.missingFacts) chips.push({ kind: 'missing', text: `${plural(score.missingFacts, 'fact')} missing`, appearance: 'inprogress' });
  if (!score.affected && unknownCount) chips.push({ kind: 'cannot_tell', text: 'Cannot tell yet', appearance: 'inprogress' });
  if (needsConfirmation) chips.push({ kind: 'confirm', text: 'Needs counsellor confirmation', appearance: 'new' });
  return chips;
};

const sourcePanel = ({ pack, sourceStates, now }) =>
  pack.sources.map((s) => {
    const st = sourceStates[s.sourceId] ?? null;
    const cd = cooldownState(st, now);
    const failed = st?.lastAttempt && !st.lastAttempt.ok;
    const t = (iso) => `${iso.slice(0, 16).replace('T', ' ')} UTC`;
    let fallbackLabel = 'Not checked yet';
    if (st?.lastConfirmedAt && failed) fallbackLabel = `Last confirmed ${t(st.lastConfirmedAt)}${st.derivedFromChanges ? ' (by the earlier impact check)' : ''} · live check failed (${st.lastAttempt.reason})`;
    else if (st?.lastConfirmedAt && st.derivedFromChanges) fallbackLabel = `Last confirmed ${t(st.lastConfirmedAt)} (by the earlier impact check)`;
    else if (st?.lastConfirmedAt) fallbackLabel = `Last confirmed ${t(st.lastConfirmedAt)}`;
    else if (failed) fallbackLabel = `Never confirmed · live check failed (${st.lastAttempt.reason})`;
    return {
      sourceId: s.sourceId,
      title: s.title,
      url: s.url,
      label: 'OFFICIAL SOURCE',
      status: !st?.lastConfirmedAt && !st?.lastAttempt ? 'never_checked' : failed ? 'live_check_failed' : 'confirmed',
      lastConfirmedAt: st?.lastConfirmedAt ?? null,
      lastAttemptAt: st?.lastAttemptAt ?? null,
      lastAttemptReason: failed ? st.lastAttempt.reason : null,
      fingerprint: st?.lastConfirmedSha256 ? st.lastConfirmedSha256.slice(0, 12) : null,
      cooldown: cd,
      fallbackLabel,
    };
  });

// cases: [{ requestKey, facts (raw property or null) }]; changes: stored ChangeEvents; sourceStates: by sourceId.
export const buildDesk = ({ pack, changes, sourceStates = {}, cases, now }) => {
  const rules = new Map(pack.rules.map((r) => [r.ruleId, r]));
  const changeById = new Map(changes.map((c) => [c.changeId, c]));
  const events = sourceEvidenceEvents({ pack, changes, sourceStates });
  const prepared = cases.map((c) => ({ requestKey: c.requestKey, raw: c.facts ?? null, ...cleanFacts(pack, c.facts) }));
  const impact = runImpact({ pack, changes, cases: prepared.map((c) => ({ requestKey: c.requestKey, facts: c.status === 'invalid' ? c.raw : c.facts })) });

  const views = impact.map((ic) => {
    const c = prepared.find((p) => p.requestKey === ic.requestKey);
    const impacts = ic.results.map((r) => impactView({ pack, result: r, rule: rules.get(r.ruleId), change: changeById.get(r.changeId) }));
    const checklist = checklistView({ items: pack.checklist ?? [], checklist: c.facts?.checklist, events, sourceStates });
    const shown = impacts.filter((i) => i.matched !== false);
    const score = {
      affected: impacts.filter((i) => i.matched === true).length,
      reVerify: checklist.filter((i) => i.displayStatus === 're_verify').length,
      intakeMonth: c.facts?.intakeMonth ?? null,
      missingFacts: missingFactNames(pack, c.facts).length,
    };
    // Chip only when a MATCHED rule needs confirmation (an unknown result is already 'Cannot tell yet').
    const needsConfirmation = shown.some((i) => i.matched === true && i.needsCounsellorConfirmation);
    const unknownCount = impacts.filter((i) => i.matched === UNKNOWN).length;
    const factsOut = {};
    for (const f of Object.keys(pack.caseSchema.facts)) factsOut[f] = c.facts ? c.facts[f] : null;
    return {
      requestKey: ic.requestKey,
      sampleData: c.facts?.label === 'SAMPLE DATA',
      matched: ic.matched,
      factsStatus: c.status,
      facts: factsOut,
      missingFacts: missingFactNames(pack, c.facts).map((f) => factLabel(pack.caseSchema, f)),
      score,
      chips: chipsFor({ score, unknownCount, needsConfirmation, factsStatus: c.status }),
      impacts: shown,
      checklist,
    };
  });
  views.sort(compareCases);
  views.forEach((v, i) => { v.rank = i + 1; });

  return {
    packId: pack.packId,
    packVersion: pack.packVersion,
    packTitle: pack.title,
    generatedAt: now,
    metrics: {
      casesAtRisk: views.filter((v) => v.score.affected > 0 || v.score.reVerify > 0).length,
      ruleChangesAwaitingReview: changes.length,
      itemsToReVerify: views.reduce((n, v) => n + v.score.reVerify, 0),
    },
    changes: changes.map((c) => ({ changeId: c.changeId, ruleId: c.ruleId, ruleTitle: rules.get(c.ruleId)?.title ?? c.ruleId, effectiveFrom: c.effectiveFrom, detectedAt: c.detectedAt, lastConfirmedAt: c.lastConfirmedAt, reviewState: REVIEW_STATE, liveWordingMissing: c.lastEvidenceState === 'quote_missing' })),
    sources: sourcePanel({ pack, sourceStates, now }),
    checkNowAllowed: pack.sources.some((s) => !cooldownState(sourceStates[s.sourceId], now).inCooldown),
    factSchema: Object.entries(pack.caseSchema.facts).map(([name, def]) => ({ name, label: def.label ?? name, type: def.type, values: def.values ?? null, valueLabels: def.valueLabels ?? null })),
    cases: views,
  };
};
