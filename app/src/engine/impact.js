// Impact mapping: ChangeEvent + case facts -> explicit, explainable match. Pure, generic.
// matched: true | false | 'unknown'. 'unknown' whenever a fact the rule needs is unknown and the
// result depends on it (never guessed). The engine decides; AI may only explain the result.
// Wording is review-oriented only: never eligibility or outcome language.
import { evaluate, UNKNOWN } from './conditions.js';
import { validateCase, migrateLegacyFacts } from './case.js';

export const MESSAGES = Object.freeze({
  true: 'Affected by a rule change - needs counsellor review',
  unknown: 'Cannot tell yet - case facts missing; counsellor to complete them',
  false: 'Not matched by this rule change on the recorded facts',
  invalid: 'Case facts are invalid; counsellor to correct them',
});

const KEY = /^[A-Z][A-Z0-9_]{0,9}-[1-9][0-9]{0,8}$/;

// caseRecord := { requestKey, facts } where facts is the raw issue property value (or null).
export const mapImpact = ({ changeEvent, rule, caseRecord, pack }) => {
  if (!KEY.test(caseRecord?.requestKey ?? '')) throw new Error('invalid request key');
  if (rule.ruleId !== changeEvent.ruleId) throw new Error('rule does not match change event');
  const base = {
    requestKey: caseRecord.requestKey,
    changeId: changeEvent.changeId,
    ruleId: rule.ruleId,
    needsCounsellorConfirmation: rule.status === 'needs_counsellor_confirmation',
  };
  const facts = caseRecord.facts;
  if (facts === null || facts === undefined) {
    const missing = [...new Set(collectFacts(rule.appliesWhen))];
    return { ...base, matched: UNKNOWN, matchedConditions: [], missingFacts: missing, caseFactsStatus: 'missing', message: MESSAGES.unknown };
  }
  const v = validateCase(migrateLegacyFacts(facts, pack.caseSchema).value, { packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist ?? null, universities: pack.universities ?? null });
  if (!v.ok) {
    return { ...base, matched: UNKNOWN, matchedConditions: [], missingFacts: [], caseFactsStatus: 'invalid', errorCount: v.errors.length, message: MESSAGES.invalid };
  }
  const r = evaluate(rule.appliesWhen, v.value);
  return {
    ...base,
    matched: r.result,
    matchedConditions: r.result === false ? [] : r.matched,
    missingFacts: r.result === UNKNOWN ? [...new Set(r.unknown.map((u) => u.fact))] : [],
    caseFactsStatus: 'ok',
    message: MESSAGES[String(r.result)],
  };
};

const collectFacts = (node) => (node.fact ? [node.fact] : (node.all ?? node.any ?? []).flatMap(collectFacts));

// One case across all change events. Case-level: true if any change matches, else unknown if any
// is unknown, else false.
export const aggregateCase = (results) => {
  const m = results.map((r) => r.matched);
  return m.includes(true) ? true : m.includes(UNKNOWN) ? UNKNOWN : false;
};

// All cases x all changes, in a stable order.
export const runImpact = ({ pack, changes, cases }) => {
  const rules = new Map(pack.rules.map((r) => [r.ruleId, r]));
  return [...cases]
    .sort((a, b) => keyOrder(a.requestKey) - keyOrder(b.requestKey) || a.requestKey.localeCompare(b.requestKey))
    .map((c) => {
      const results = changes.map((ch) => mapImpact({ changeEvent: ch, rule: rules.get(ch.ruleId), caseRecord: c, pack }));
      return { requestKey: c.requestKey, matched: aggregateCase(results), results };
    });
};

const keyOrder = (k) => Number(String(k).split('-')[1]) || 0;
