// Today's Desk v1 model. Pure and deterministic: same inputs -> same output and order.
// Code decides (impact, checklist status, rank); the UI and the agent only display or explain it.
// Wording is review-only: never eligibility or outcome language.
import {
  runImpact, UNKNOWN, checklistView, sourceEvidenceEvents, describeCondition, factLabel, migrateLegacyFacts, validateCase,
  universitiesView, universitiesLine, UNIVERSITY_STATUSES,
  readReceiptsRecord, readUpdatesRecord, impactReview, receiptStatus, factsHash, ruleFactNames, medianMs, taskIdempotencyKey,
} from '../engine/index.js';
import { cooldownState } from './guard.js';
import { handVerifiedView, handVerifiedOutput } from './hand-verify.js';
import { receiptView, STATE_TEXT } from './receipts.js';
import { buildTimeText } from './build-time.js';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthText = (m) => (m ? `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : null);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const keyNum = (k) => Number(String(k).split('-')[1]) || 0;

const cleanFacts = (pack, raw) => {
  if (!raw) return { facts: null, status: 'missing' };
  const v = validateCase(migrateLegacyFacts(raw, pack.caseSchema).value, { packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist ?? [], universities: pack.universities ?? null });
  return v.ok ? { facts: v.value, status: 'ok' } : { facts: null, status: 'invalid' };
};

const missingFactNames = (pack, facts) =>
  Object.keys(pack.caseSchema.facts).filter((f) => !facts || facts[f] === null || facts[f] === undefined || facts[f] === 'unknown');

const impactView = ({ pack, result, rule, change, review, followUpTask }) => ({
  ruleId: rule.ruleId,
  ruleTitle: rule.title,
  ruleFacts: ruleFactNames(rule),
  matched: result.matched,
  message: result.message,
  matchedConditions: (result.matchedConditions ?? []).map((c) => describeCondition(pack.caseSchema, c)),
  missingFacts: (result.missingFacts ?? []).map((f) => factLabel(pack.caseSchema, f)),
  needsCounsellorConfirmation: rule.status === 'needs_counsellor_confirmation',
  confirmationReason: rule.confirmationReason ?? null,
  reviewInstruction: rule.reviewInstruction ?? null,
  change: {
    changeId: change.changeId,
    ruleVersion: change.toVersion,
    effectiveFrom: change.effectiveFrom,
    lastConfirmedAt: change.lastConfirmedAt,
    liveWordingMissing: change.lastEvidenceState === 'quote_missing',
    basis: change.basis ?? 'live check',
    verification: change.basis ? buildTimeText(change.buildTimeCapturedAt) : null,
  },
  // Review state is derived from the Decision Receipts (never stored separately). Decisions apply to matched impacts.
  review: {
    state: review.state,
    stateText: STATE_TEXT[review.state],
    needsDecision: result.matched === true && review.needsDecision,
    canDecide: result.matched === true && review.needsDecision,
    supersededReason: review.supersededReason,
    currentReceiptId: review.current?.receiptId ?? null,
    followUpTask,
  },
  evidence: {
    archived: { label: change.evidence.from.label, url: change.evidence.from.url, archivedAt: change.evidence.from.archivedAt, quote: change.evidence.from.quote },
    live: { label: change.evidence.to.label, url: change.evidence.to.url, effectiveFrom: change.effectiveFrom, quote: change.evidence.to.quote },
  },
});

// Deadline alerts (v2). ProofPass holds no deadline other than the intake month, so the "deadline" is the first day of
// that month (UTC). alertLevel = how many of the configured alert thresholds (days) the intake is already inside.
export const DEFAULT_ALERT_DAYS = [14, 7, 3];
export const intakeAlert = (intakeMonth, now, alertDays = DEFAULT_ALERT_DAYS) => {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(intakeMonth ?? ''));
  const nowMs = Date.parse(now);
  if (!m || Number.isNaN(nowMs)) return { daysToIntake: null, alertLevel: 0 };
  const today = Math.floor(nowMs / 86400000);
  const start = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1) / 86400000);
  const days = start - today;
  if (days < 0) return { daysToIntake: null, alertLevel: 0, intakeStarted: true }; // the intake month has already started
  return { daysToIntake: days, alertLevel: alertDays.filter((t) => days <= t).length };
};

// A started intake month stays the most urgent (it ranked first by earliest month before alerts existed).
const rankLevel = (s) => (s.intakeStarted ? 99 : s.alertLevel ?? 0);

// Lexicographic, deterministic: affected by unreviewed change > re_verify items > deadline alert level > intake soonest > missing facts > key.
export const compareCases = (a, b) =>
  b.score.affected - a.score.affected ||
  b.score.reVerify - a.score.reVerify ||
  rankLevel(b.score) - rankLevel(a.score) ||
  (a.score.intakeMonth ?? '9999-99').localeCompare(b.score.intakeMonth ?? '9999-99') ||
  b.score.missingFacts - a.score.missingFacts ||
  keyNum(a.requestKey) - keyNum(b.requestKey) || a.requestKey.localeCompare(b.requestKey);

const chipsFor = ({ alertCount = 3, score, unknownCount, needsConfirmation, factsStatus, superseded, awaitingInfo, allReviewed }) => {
  const chips = [];
  if (superseded) chips.push({ kind: 'superseded', text: `${plural(superseded, 'decision')} superseded: needs re-review`, appearance: 'removed' });
  if (score.affected) chips.push({ kind: 'affected', text: `Affected by ${plural(score.affected, 'unreviewed rule change')}`, appearance: 'removed' });
  if (awaitingInfo) chips.push({ kind: 'awaiting_info', text: 'Waiting for more information', appearance: 'inprogress' });
  if (allReviewed) chips.push({ kind: 'reviewed', text: 'All rule changes reviewed', appearance: 'success' });
  if (score.reVerify) chips.push({ kind: 're_verify', text: `${plural(score.reVerify, 'item')} to re-verify`, appearance: 'moved' });
  if (score.alertLevel > 0) chips.push({ kind: 'deadline', text: `Intake starts in ${plural(score.daysToIntake, 'day')}`, appearance: score.alertLevel >= alertCount ? 'removed' : 'inprogress' });
  chips.push({ kind: 'intake', text: score.intakeMonth ? `Intake ${monthText(score.intakeMonth)}` : 'Intake not recorded', appearance: 'default' });
  if (factsStatus === 'missing') chips.push({ kind: 'missing', text: 'No case facts yet', appearance: 'inprogress' });
  else if (factsStatus === 'invalid') chips.push({ kind: 'missing', text: 'Case facts need correcting', appearance: 'inprogress' });
  else if (score.missingFacts) chips.push({ kind: 'missing', text: `${plural(score.missingFacts, 'fact')} missing`, appearance: 'inprogress' });
  if (!score.affected && unknownCount) chips.push({ kind: 'cannot_tell', text: 'Cannot tell yet', appearance: 'inprogress' });
  if (needsConfirmation) chips.push({ kind: 'confirm', text: 'Needs counsellor confirmation', appearance: 'new' });
  return chips;
};

const sourcePanel = ({ pack, sourceStates, now, handRecords = {} }) =>
  pack.sources.map((s) => {
    const st = sourceStates[s.sourceId] ?? null;
    const cd = cooldownState(st, now);
    const failed = st?.lastAttempt && !st.lastAttempt.ok;
    const t = (iso) => `${iso.slice(0, 16).replace('T', ' ')} UTC`;
    const bt = st?.buildTimeCapturedAt ?? null;
    let fallbackLabel = 'Not checked yet';
    if (st?.lastConfirmedAt && failed) fallbackLabel = `Last confirmed ${t(st.lastConfirmedAt)}${st.derivedFromChanges ? ' (by the earlier impact check)' : ''} · live check failed (${st.lastAttempt.reason})`;
    else if (st?.lastConfirmedAt && st.derivedFromChanges) fallbackLabel = `Last confirmed ${t(st.lastConfirmedAt)} (by the earlier impact check)`;
    else if (st?.lastConfirmedAt) fallbackLabel = `Last confirmed ${t(st.lastConfirmedAt)}`;
    else if (failed && bt) fallbackLabel = `${buildTimeText(bt)} · live check failed (${st.lastAttempt.reason})`;
    else if (failed) fallbackLabel = `Never confirmed · live check failed (${st.lastAttempt.reason})`;
    return {
      sourceId: s.sourceId,
      title: s.title,
      url: s.url,
      label: 'OFFICIAL SOURCE',
      status: !st?.lastConfirmedAt && !st?.lastAttempt ? 'never_checked' : failed ? 'live_check_failed' : 'confirmed',
      lastConfirmedAt: st?.lastConfirmedAt ?? null,
      buildTimeCapturedAt: bt,
      buildTimeText: bt ? buildTimeText(bt) : null,
      lastAttemptAt: st?.lastAttemptAt ?? null,
      lastAttemptReason: failed ? st.lastAttempt.reason : null,
      fingerprint: st?.lastConfirmedSha256 ? st.lastConfirmedSha256.slice(0, 12) : null,
      cooldown: cd,
      fallbackLabel,
      // Counsellor's manual check: a separate field, never merged into the live-check fields (D-039, D-050).
      lastHandVerified: handVerifiedOutput(handVerifiedView(handRecords[s.sourceId] ?? null, { pack, sourceId: s.sourceId, now })),
    };
  });

// cases: [{ requestKey, facts (raw property or null) }]; changes: stored ChangeEvents; sourceStates: by sourceId.
// cases[].receipts: raw `proofpass.receipts` property (or null). aggregates: anonymous review aggregates (KVS).
// receiptKey: the installation's receipt signing key (null = no key yet, so any stored receipt is refused).
export const buildDesk = ({ pack, changes, sourceStates = {}, cases, now, aggregates = null, receiptKey = null, handRecords = {}, alertDays = DEFAULT_ALERT_DAYS }) => {
  const allowedHosts = pack.allowedHosts;
  const rules = new Map(pack.rules.map((r) => [r.ruleId, r]));
  const changeById = new Map(changes.map((c) => [c.changeId, c]));
  const changeByRule = new Map(changes.map((c) => [c.ruleId, c]));
  const events = sourceEvidenceEvents({ pack, changes, sourceStates });
  const prepared = cases.map((c) => ({ requestKey: c.requestKey, raw: c.facts ?? null, receiptsRaw: c.receipts ?? null, updatesRaw: c.studentUpdates ?? null, ...cleanFacts(pack, c.facts) }));
  const impact = runImpact({ pack, changes, cases: prepared.map((c) => ({ requestKey: c.requestKey, facts: c.status === 'invalid' ? c.raw : c.facts })) });

  const views = impact.map((ic) => {
    const c = prepared.find((p) => p.requestKey === ic.requestKey);
    const rr = readReceiptsRecord(c.receiptsRaw, { pack, requestKey: ic.requestKey, key: receiptKey });
    const receipts = rr.ok ? rr.value.receipts : [];
    const statusOf = (receipt) => {
      const rule = rules.get(receipt.ruleId);
      return receiptStatus({
        receipt,
        change: changeByRule.get(receipt.ruleId) ?? null,
        sourceState: rule ? sourceStates[rule.sourceId] : null,
        currentFactsHash: c.facts && rule ? factsHash(c.facts, ruleFactNames(rule)) : null,
      });
    };
    const impacts = ic.results.map((r) => {
      const rule = rules.get(r.ruleId);
      const change = changeById.get(r.changeId);
      const review = impactReview({ receipts: receipts.filter((x) => x.ruleId === r.ruleId), statusOf });
      const task = rr.ok ? rr.value.tasks[taskIdempotencyKey({ requestKey: ic.requestKey, ruleId: r.ruleId, ruleVersion: change.toVersion })] : null;
      return impactView({ pack, result: r, rule, change, review, followUpTask: task?.taskKey ?? null });
    });
    const checklist = checklistView({ items: pack.checklist ?? [], checklist: c.facts?.checklist, events, sourceStates });
    const shown = impacts.filter((i) => i.matched !== false);
    const score = {
      affected: impacts.filter((i) => i.review.needsDecision).length,
      reVerify: checklist.filter((i) => i.displayStatus === 're_verify').length,
      intakeMonth: c.facts?.intakeMonth ?? null,
      ...intakeAlert(c.facts?.intakeMonth, now, alertDays),
      missingFacts: missingFactNames(pack, c.facts).length,
    };
    // Chip only when a MATCHED rule needs confirmation (an unknown result is already 'Cannot tell yet').
    const needsConfirmation = shown.some((i) => i.matched === true && i.needsCounsellorConfirmation);
    const unknownCount = impacts.filter((i) => i.matched === UNKNOWN).length;
    const matchedImpacts = impacts.filter((i) => i.matched === true);
    const superseded = matchedImpacts.filter((i) => i.review.state === 'superseded').length;
    const awaitingInfo = matchedImpacts.some((i) => i.review.state === 'awaiting_info');
    const allReviewed = matchedImpacts.length > 0 && !matchedImpacts.some((i) => i.review.needsDecision);
    const factsOut = {};
    for (const f of Object.keys(pack.caseSchema.facts)) factsOut[f] = c.facts ? c.facts[f] : null;
    // Universities (D-056): links only. Shown next to a flag; never scored or ranked.
    const unis = universitiesView(c.facts?.universities, pack.universities);
    return {
      requestKey: ic.requestKey,
      sampleData: c.facts?.label === 'SAMPLE DATA',
      matched: ic.matched,
      factsStatus: c.status,
      facts: factsOut,
      universities: unis,
      universitiesLine: universitiesLine(unis),
      missingFacts: missingFactNames(pack, c.facts).map((f) => factLabel(pack.caseSchema, f)),
      score,
      chips: chipsFor({ alertCount: alertDays.length, score, unknownCount, needsConfirmation, factsStatus: c.status, superseded, awaitingInfo, allReviewed }),
      impacts: shown,
      checklist,
      receiptsStatus: rr.ok ? 'ok' : 'invalid',
      // Published student updates (signed, validated); newest first. Only ProofPass-published updates appear.
      studentUpdates: [...readUpdatesRecord(c.updatesRaw, { requestKey: ic.requestKey, key: receiptKey, allowedHosts }).value.updates].reverse(),
      receipts: [...receipts].sort((a, b) => b.decidedAt.localeCompare(a.decidedAt)).map((r) => receiptView(r, statusOf(r))),
    };
  });
  views.sort(compareCases);
  views.forEach((v, i) => { v.rank = i + 1; });
  // A rule change counts as reviewed when no matched case still needs a decision on it.
  // 2.8.1 (D-053): with no case views nothing can be attributed to a rule change, so the METRIC counts none as reviewed
  // (it used to be vacuously all of them). `reviewedChanges` itself, and so changes[].reviewState read by the agent, is unchanged.
  const reviewedChanges = new Set(changes.filter((ch) => !views.some((v) => v.impacts.some((i) => i.ruleId === ch.ruleId && i.review.needsDecision))).map((ch) => ch.changeId));

  const reviewedMetric = views.length === 0 ? 0 : reviewedChanges.size;

  return {
    packId: pack.packId,
    packVersion: pack.packVersion,
    packTitle: pack.title,
    generatedAt: now,
    metrics: {
      casesNeedingReview: views.filter((v) => v.score.affected > 0 || v.score.reVerify > 0).length,
      ruleChangesReviewed: reviewedMetric,
      ruleChangesTotal: changes.length,
      ruleChangesAwaitingReview: changes.length - reviewedMetric,
      itemsToReVerify: views.reduce((n, v) => n + v.score.reVerify, 0),
      decisionsRecorded: aggregates?.counts ? Object.values(aggregates.counts).reduce((a, b) => a + b, 0) : 0,
      medianReviewMs: medianMs(aggregates?.durationsMs ?? []),
    },
    changes: changes.map((c) => ({ changeId: c.changeId, ruleId: c.ruleId, ruleTitle: rules.get(c.ruleId)?.title ?? c.ruleId, effectiveFrom: c.effectiveFrom, detectedAt: c.detectedAt, lastConfirmedAt: c.lastConfirmedAt, basis: c.basis ?? 'live check', buildTimeCapturedAt: c.buildTimeCapturedAt ?? null, reviewState: reviewedChanges.has(c.changeId) ? 'reviewed' : 'awaiting_review', liveWordingMissing: c.lastEvidenceState === 'quote_missing' })),
    alertDays,
    sources: sourcePanel({ pack, sourceStates, now, handRecords }),
    checkNowAllowed: pack.sources.some((s) => !cooldownState(sourceStates[s.sourceId], now).inCooldown),
    factSchema: Object.entries(pack.caseSchema.facts).map(([name, def]) => ({ name, label: def.label ?? name, type: def.type, values: def.values ?? null, valueLabels: def.valueLabels ?? null })),
    universityOptions: (pack.universities ?? []).map((u) => ({ id: u.id, name: u.name })),
    universityStatuses: [...UNIVERSITY_STATUSES],
    cases: views,
  };
};
