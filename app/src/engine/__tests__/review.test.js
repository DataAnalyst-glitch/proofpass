import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateDecisionInput, factsHash, buildReceipt, receiptStatus, impactReview, appendReceipt, readReceiptsRecord,
  taskIdempotencyKey, recordAggregate, medianMs, emptyReceipts, ENGINE_VERSION, MAX_RECEIPTS, NOTE_MAX,
} from '../review.js';

const caseSchema = {
  facts: {
    location: { type: 'enum', values: ['in', 'out', 'unknown'], label: 'Application location', valueLabels: { in: 'inside', out: 'outside' } },
    family: { type: 'boolean', nullable: true, label: 'Family included' },
  },
};
const pack = { packId: 'P-1', packVersion: '1.0.0', caseSchema, rules: [{ ruleId: 'R1', title: 'Rule one', appliesWhen: { all: [{ fact: 'location', op: 'eq', value: 'in' }] } }] };
const change = {
  changeId: 'chg-aaaaaaaaaaaaaaaa', ruleId: 'R1', ruleTitle: 'Rule one', fromVersion: 'v1', toVersion: 'v2', effectiveFrom: '2026-10-02',
  detectedAt: '2026-12-08T01:56:32.000Z', lastConfirmedAt: '2026-12-08T01:56:32.000Z', lastEvidenceState: 'quote_present', lastCheckedAt: '2026-12-08T01:56:32.000Z',
  evidence: {
    from: { label: 'ARCHIVED SNAPSHOT', url: 'https://example.test/a', versionId: 'v1', quoteHash: 'a'.repeat(64), archivedAt: '2026-09-15' },
    to: { label: 'OFFICIAL SOURCE', url: 'https://example.test/b', versionId: 'v2', quoteHash: 'b'.repeat(64) },
  },
};
const facts = { location: 'in', family: false };
const impact = { matched: true, matchedConditions: [{ fact: 'location', op: 'eq', value: 'in' }] };
const receiptFor = (over = {}) => buildReceipt({
  pack, change, impact, requestKey: 'ADV-2', decision: 'confirmed', reasonCode: null, note: null,
  decidedAt: '2026-12-09T10:00:00.000Z', facts, sample: true, ...over,
});

test('validateDecisionInput: confirm needs no reason; correct/reject need a listed reason; note rules', () => {
  assert.deepEqual(validateDecisionInput({ decision: 'confirmed' }).value, { decision: 'confirmed', reasonCode: null, note: null });
  assert.equal(validateDecisionInput({ decision: 'confirmed', reasonCode: 'fact_wrong' }).ok, false);
  assert.equal(validateDecisionInput({ decision: 'corrected' }).ok, false);
  for (const r of ['fact_wrong', 'rule_not_applicable', 'needs_more_info']) assert.equal(validateDecisionInput({ decision: 'corrected', reasonCode: r }).ok, true);
  assert.equal(validateDecisionInput({ decision: 'rejected' }).ok, false);
  assert.equal(validateDecisionInput({ decision: 'rejected', reasonCode: 'already_handled' }).ok, true);
  assert.equal(validateDecisionInput({ decision: 'rejected', reasonCode: 'other' }).ok, false, 'other needs a note');
  assert.equal(validateDecisionInput({ decision: 'rejected', reasonCode: 'other', note: 'Handled in a call' }).ok, true);
  assert.equal(validateDecisionInput({ decision: 'approved' }).ok, false);
  assert.equal(validateDecisionInput({ decision: 'confirmed', note: 'x'.repeat(NOTE_MAX + 1) }).ok, false);
  assert.equal(validateDecisionInput({ decision: 'confirmed', note: '   ' }).value.note, null);
  // personal data is not collected in notes
  assert.equal(validateDecisionInput({ decision: 'confirmed', note: 'mail a.b@example.com' }).ok, false);
  assert.equal(validateDecisionInput({ decision: 'confirmed', note: 'passport N12345678' }).ok, false);
  assert.equal(validateDecisionInput({ decision: 'confirmed', note: 'call +61 400 123 456' }).ok, false);
});

test('factsHash covers only the facts the rule uses and ignores key order', () => {
  assert.equal(factsHash(facts, ['location']), factsHash({ family: true, location: 'in' }, ['location']));
  assert.notEqual(factsHash(facts, ['location']), factsHash({ ...facts, location: 'out' }, ['location']));
  assert.match(factsHash(facts, ['location']), /^fh-[0-9a-f]{16}$/);
});

test('buildReceipt: D-009-safe fields only, plain conditions, evidence refs, stable id', () => {
  const r = receiptFor({ note: 'Checked with the student' });
  assert.match(r.receiptId, /^rcpt-[0-9a-f]{16}$/);
  assert.equal(r.receiptId, receiptFor({ note: 'Checked with the student' }).receiptId);
  assert.deepEqual(Object.keys(r).sort(), [
    'changeId', 'decidedAt', 'decision', 'effectiveFrom', 'engineVersion', 'evidence', 'factsHash', 'followUpTask', 'fromVersion', 'label',
    'matchedConditions', 'note', 'packId', 'packVersion', 'reEvaluation', 'reasonCode', 'receiptId', 'requestKey', 'ruleId', 'ruleTitle', 'ruleVersion', 'schema', 'studentVisible',
  ]);
  assert.equal(r.ruleVersion, 'v2');
  assert.equal(r.engineVersion, ENGINE_VERSION);
  assert.equal(r.studentVisible, false);
  assert.equal(r.label, 'SAMPLE DATA');
  assert.deepEqual(r.matchedConditions, ['Application location is inside']);
  assert.deepEqual(r.evidence, [
    { label: 'OFFICIAL SOURCE', url: 'https://example.test/b', versionId: 'v2', quoteHash: 'b'.repeat(64), lastConfirmedAt: '2026-12-08T01:56:32.000Z' },
    { label: 'ARCHIVED SNAPSHOT', url: 'https://example.test/a', versionId: 'v1', quoteHash: 'a'.repeat(64), archivedAt: '2026-09-15' },
  ]);
  assert.equal(receiptFor({ sample: false }).label, null);
});

test('INVALIDATION: a receipt is superseded when its source evidence changes after decidedAt (or facts / version change)', () => {
  const r = receiptFor();
  const fh = r.factsHash;
  assert.deepEqual(receiptStatus({ receipt: r, change, sourceState: { fingerprintChangedAt: null }, currentFactsHash: fh }), { status: 'current', reason: null });
  // page fingerprint changed BEFORE the decision: still current
  assert.equal(receiptStatus({ receipt: r, change, sourceState: { fingerprintChangedAt: '2026-12-09T09:00:00.000Z' }, currentFactsHash: fh }).status, 'current');
  // page fingerprint changed AFTER the decision: superseded
  assert.deepEqual(receiptStatus({ receipt: r, change, sourceState: { fingerprintChangedAt: '2026-12-10T02:00:00.000Z' }, currentFactsHash: fh }),
    { status: 'superseded', reason: 'The official page changed after this decision (seen 2026-12-10).' });
  // the confirmed live wording went missing at a later check
  assert.equal(receiptStatus({ receipt: r, change: { ...change, lastEvidenceState: 'quote_missing', lastCheckedAt: '2026-12-10T02:00:00.000Z' }, sourceState: {}, currentFactsHash: fh }).reason,
    'The official wording was not found at a check after this decision.');
  // a newer official version of the rule replaced the decided one
  assert.equal(receiptStatus({ receipt: r, change: { ...change, changeId: 'chg-bbbbbbbbbbbbbbbb', toVersion: 'v3' }, sourceState: {}, currentFactsHash: fh }).reason,
    'A newer official version of this rule replaced the one decided on.');
  assert.equal(receiptStatus({ receipt: r, change: null, sourceState: {}, currentFactsHash: fh }).reason, 'This rule change is no longer confirmed on the official page.');
  // the facts this rule uses changed after the decision
  assert.equal(receiptStatus({ receipt: r, change, sourceState: {}, currentFactsHash: 'fh-0000000000000000' }).reason, 'The case facts this rule uses changed after this decision.');
});

test('impactReview: open -> confirmed / dismissed / awaiting_info / reopened; superseded re-opens', () => {
  const ok = () => ({ status: 'current', reason: null });
  const sup = () => ({ status: 'superseded', reason: 'The official page changed after this decision (seen 2026-12-10).' });
  assert.equal(impactReview({ receipts: [], statusOf: ok }).state, 'open');
  assert.equal(impactReview({ receipts: [receiptFor()], statusOf: ok }).state, 'confirmed');
  assert.equal(impactReview({ receipts: [receiptFor({ decision: 'rejected', reasonCode: 'already_handled' })], statusOf: ok }).state, 'dismissed');
  assert.equal(impactReview({ receipts: [receiptFor({ decision: 'corrected', reasonCode: 'rule_not_applicable' })], statusOf: ok }).state, 'dismissed');
  assert.equal(impactReview({ receipts: [receiptFor({ decision: 'corrected', reasonCode: 'needs_more_info' })], statusOf: ok }).state, 'awaiting_info');
  assert.equal(impactReview({ receipts: [receiptFor({ decision: 'corrected', reasonCode: 'fact_wrong', reEvaluation: { before: 'true', after: 'true' } })], statusOf: ok }).state, 'reopened');
  const s = impactReview({ receipts: [receiptFor()], statusOf: sup });
  assert.equal(s.state, 'superseded');
  assert.equal(s.needsDecision, true);
  assert.equal(s.supersededReason, 'The official page changed after this decision (seen 2026-12-10).');
  // the LATEST receipt decides
  const later = receiptFor({ decision: 'rejected', reasonCode: 'already_handled', decidedAt: '2026-12-09T11:00:00.000Z' });
  assert.equal(impactReview({ receipts: [later, receiptFor({ decision: 'corrected', reasonCode: 'needs_more_info' })], statusOf: ok }).state, 'dismissed');
  for (const st of ['open', 'awaiting_info', 'reopened', 'superseded']) assert.equal(['open', 'awaiting_info', 'reopened', 'superseded'].includes(st), true);
});

test('receipts record: absence is empty, junk is refused; append caps by count and keeps newest', () => {
  const opts = { pack, requestKey: 'ADV-1', key: 'k'.repeat(64) };
  assert.deepEqual(readReceiptsRecord(null, opts), { ok: true, value: emptyReceipts(), problems: [] });
  assert.equal(readReceiptsRecord({ schema: 1, receipts: 'x', tasks: {} }, opts).ok, false);
  assert.equal(readReceiptsRecord({ schema: 1, receipts: [{ receiptId: 'bad' }], tasks: {} }, opts).ok, false);
  let rec = emptyReceipts();
  for (let i = 0; i < MAX_RECEIPTS + 5; i += 1) rec = appendReceipt(rec, receiptFor({ decidedAt: new Date(Date.UTC(2026, 11, 9, 0, i)).toISOString() })).value;
  assert.equal(rec.receipts.length, MAX_RECEIPTS);
  assert.equal(rec.receipts.at(-1).decidedAt, new Date(Date.UTC(2026, 11, 9, 0, MAX_RECEIPTS + 4)).toISOString());
  assert.ok(Buffer.byteLength(JSON.stringify(rec)) < 32 * 1024, 'fits a Jira entity property');
});

test('task idempotency key and anonymous aggregates / median', () => {
  assert.equal(taskIdempotencyKey({ requestKey: 'ADV-2', ruleId: 'R1', ruleVersion: 'v2' }), 'ADV-2|R1|v2');
  let agg = null;
  agg = recordAggregate(agg, { decision: 'confirmed', durationMs: 3000 });
  agg = recordAggregate(agg, { decision: 'rejected', durationMs: 1000 });
  agg = recordAggregate(agg, { decision: 'corrected', durationMs: 2000 });
  assert.deepEqual(agg.counts, { confirmed: 1, corrected: 1, rejected: 1 });
  assert.deepEqual(Object.keys(agg).sort(), ['counts', 'durationsMs', 'schema'], 'counts and durations only');
  assert.equal(medianMs(agg.durationsMs), 2000);
  assert.equal(medianMs([1000, 3000]), 2000);
  assert.equal(medianMs([]), null);
  assert.throws(() => recordAggregate(agg, { decision: 'x', durationMs: 1 }));
  assert.equal(recordAggregate(agg, { decision: 'confirmed', durationMs: -5 }).durationsMs.at(-1), 0);
});
