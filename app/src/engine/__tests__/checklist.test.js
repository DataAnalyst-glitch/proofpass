import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateChecklistRecord, applyChecklistUpdate, checklistView, checklistItemView, sourceEvidenceEvents, CHECKLIST_STATUSES,
  describeCondition, describeFactValue, factLabel, migrateLegacyFacts, validateCase, validatePack,
} from '../index.js';
import { makePack, fullCase } from './fixture.js';

const withChecklist = () => {
  const p = makePack();
  const live = p.rules[0].versions[1].evidence;
  p.checklist = [
    { itemId: 'doc-a', title: 'Document A', sourceId: 'XX-S1', guidance: 'status only', evidence: { ...live } },
    { itemId: 'doc-b', title: 'Document B', sourceId: 'XX-S1', evidence: { ...p.rules[1].versions[1].evidence } },
  ];
  return p;
};
const T0 = '2030-01-05T00:00:00.000Z';

test('statuses are exactly not_started | collected | verified_by_counsellor (re_verify is derived only)', () => {
  assert.deepEqual(CHECKLIST_STATUSES, ['not_started', 'collected', 'verified_by_counsellor']);
});

test('applyChecklistUpdate: every transition, server time, verifiedAt only when verified', () => {
  const p = withChecklist();
  let c = {};
  for (const from of CHECKLIST_STATUSES) {
    for (const to of CHECKLIST_STATUSES) {
      c = applyChecklistUpdate({ checklist: { 'doc-a': { status: from, updatedAt: T0, verifiedAt: from === 'verified_by_counsellor' ? T0 : null } }, items: p.checklist, itemId: 'doc-a', status: to, now: '2030-02-01T00:00:00.000Z' });
      assert.deepEqual(c['doc-a'], { status: to, updatedAt: '2030-02-01T00:00:00.000Z', verifiedAt: to === 'verified_by_counsellor' ? '2030-02-01T00:00:00.000Z' : null }, `${from} -> ${to}`);
      assert.deepEqual(validateChecklistRecord(c, p.checklist), []);
    }
  }
  assert.throws(() => applyChecklistUpdate({ checklist: {}, items: p.checklist, itemId: 'nope', status: 'collected', now: T0 }), /unknown checklist item/);
  assert.throws(() => applyChecklistUpdate({ checklist: {}, items: p.checklist, itemId: 'doc-a', status: 're_verify', now: T0 }), /invalid checklist status/);
  assert.throws(() => applyChecklistUpdate({ checklist: {}, items: p.checklist, itemId: 'doc-a', status: 'collected', now: 'yesterday' }), /invalid time/);
});

test('validateChecklistRecord rejects unknown items, extra keys (no contents), bad status/time, inconsistent verifiedAt', () => {
  const items = withChecklist().checklist;
  assert.ok(validateChecklistRecord([], items).length);
  assert.match(validateChecklistRecord({ 'doc-z': { status: 'collected', updatedAt: T0, verifiedAt: null } }, items).join(), /unknown item/);
  assert.match(validateChecklistRecord({ 'doc-a': { status: 'collected', updatedAt: T0, verifiedAt: null, fileContent: 'x' } }, items).join(), /unexpected keys/);
  assert.match(validateChecklistRecord({ 'doc-a': { status: 'done', updatedAt: T0, verifiedAt: null } }, items).join(), /status/);
  assert.match(validateChecklistRecord({ 'doc-a': { status: 'collected', updatedAt: 'x', verifiedAt: null } }, items).join(), /updatedAt/);
  assert.match(validateChecklistRecord({ 'doc-a': { status: 'verified_by_counsellor', updatedAt: T0, verifiedAt: null } }, items).join(), /verifiedAt/);
  assert.match(validateChecklistRecord({ 'doc-a': { status: 'collected', updatedAt: T0, verifiedAt: T0 } }, items).join(), /verifiedAt/);
  assert.match(validateChecklistRecord({ 'doc-a': null }, items).join(), /object/);
});

test('validateCase accepts a checklist only when the pack has one; copies it', () => {
  const p = withChecklist();
  const rec = { ...fullCase(), checklist: { 'doc-a': { status: 'collected', updatedAt: T0, verifiedAt: null } } };
  assert.match(validateCase(rec, { packId: p.packId, caseSchema: p.caseSchema }).errors.join(), /not supported/);
  const v = validateCase(rec, { packId: p.packId, caseSchema: p.caseSchema, checklistItems: p.checklist });
  assert.ok(v.ok);
  assert.deepEqual(v.value.checklist, rec.checklist);
  assert.notEqual(v.value.checklist, rec.checklist);
});

test('re_verify: rule change effective after the verified DATE, page change after verifiedAt, or quote missing', () => {
  const p = withChecklist();
  const item = p.checklist[0];
  const entry = (at) => ({ status: 'verified_by_counsellor', updatedAt: at, verifiedAt: at });
  const rule = [{ kind: 'rule_effective', date: '2030-01-01', ruleId: 'XX-R1-LOCATION' }];
  assert.equal(checklistItemView({ item, entry: entry('2029-12-31T23:00:00.000Z'), events: rule }).displayStatus, 're_verify');
  assert.match(checklistItemView({ item, entry: entry('2029-12-31T23:00:00.000Z'), events: rule }).reVerifyReason, /Verified on 2029-12-31, but an official rule change took effect on 2030-01-01/);
  assert.equal(checklistItemView({ item, entry: entry('2030-01-01T01:00:00.000Z'), events: rule }).displayStatus, 'verified_by_counsellor', 'same day = not after');
  const page = [{ kind: 'page_changed', at: '2030-03-01T10:00:00.000Z' }];
  assert.equal(checklistItemView({ item, entry: entry('2030-03-01T09:59:59.000Z'), events: page }).displayStatus, 're_verify');
  assert.equal(checklistItemView({ item, entry: entry('2030-03-01T10:00:01.000Z'), events: page }).displayStatus, 'verified_by_counsellor');
  assert.match(checklistItemView({ item, entry: entry('2029-12-01T00:00:00.000Z'), events: [...rule, ...page] }).reVerifyReason, /\(\+1 more\)/);
  const missing = checklistItemView({ item, entry: entry('2031-01-01T00:00:00.000Z'), events: [], itemEvidenceState: 'quote_missing' });
  assert.equal(missing.displayStatus, 're_verify');
  assert.match(missing.reVerifyReason, /not found/);
  for (const status of ['not_started', 'collected']) {
    assert.equal(checklistItemView({ item, entry: { status, updatedAt: T0, verifiedAt: null }, events: [...rule, ...page], itemEvidenceState: 'quote_missing' }).displayStatus, status, 'only verified items need re-verifying');
  }
  assert.equal(checklistItemView({ item, entry: undefined }).displayStatus, 'not_started');
  // several rule changes on the same day read as one event
  const sameDay = [...rule, { ...rule[0], ruleId: 'XX-R2-MEMBERS' }];
  assert.equal(checklistItemView({ item, entry: entry('2029-12-31T23:00:00.000Z'), events: sameDay }).reVerifyReason, 'Verified on 2029-12-31, but an official rule change took effect on 2030-01-01.');
  // re-verifying (a new verifiedAt after the events) clears re_verify
  assert.equal(checklistItemView({ item, entry: entry('2030-03-02T00:00:00.000Z'), events: [...rule, ...page] }).displayStatus, 'verified_by_counsellor');
});

test('sourceEvidenceEvents + checklistView wire changes and source states per source', () => {
  const p = withChecklist();
  const events = sourceEvidenceEvents({
    pack: p,
    changes: [{ ruleId: 'XX-R1-LOCATION', effectiveFrom: '2030-01-01' }, { ruleId: 'XX-R3-UNCHANGED', effectiveFrom: null }, { ruleId: 'NOPE', effectiveFrom: '2030-01-01' }],
    sourceStates: { 'XX-S1': { fingerprintChangedAt: '2030-03-01T10:00:00.000Z' }, 'XX-S9': { fingerprintChangedAt: '2030-03-01T10:00:00.000Z' } },
  });
  assert.deepEqual(events, { 'XX-S1': [{ kind: 'rule_effective', date: '2030-01-01', ruleId: 'XX-R1-LOCATION' }, { kind: 'page_changed', at: '2030-03-01T10:00:00.000Z' }] });
  const view = checklistView({ items: p.checklist, checklist: { 'doc-a': { status: 'verified_by_counsellor', updatedAt: T0, verifiedAt: T0 } }, events, sourceStates: { 'XX-S1': { itemStates: { 'doc-b': 'quote_missing' } } } });
  assert.deepEqual(view.map((v) => v.displayStatus), ['re_verify', 'not_started']);
  assert.deepEqual(Object.keys(view[0]).sort(), ['displayStatus', 'evidence', 'guidance', 'itemId', 'reVerifyReason', 'sourceId', 'status', 'title', 'updatedAt', 'verifiedAt']);
  assert.equal(view[1].guidance, null);
  assert.deepEqual(checklistView({ items: p.checklist, checklist: undefined }).map((v) => v.status), ['not_started', 'not_started']);
});

test('pack validator: checklist items need unique ids, known source, live official quote', () => {
  const p = withChecklist();
  assert.deepEqual(validatePack(p), []);
  const bad = withChecklist();
  bad.checklist.push({ ...bad.checklist[0] });
  bad.checklist.push({ itemId: 'doc-c', title: '', sourceId: 'XX-S9', evidence: { ...bad.rules[0].versions[0].evidence } });
  const errors = validatePack(bad).join('\n');
  assert.match(errors, /checklist\[2\]\.itemId: unique/);
  assert.match(errors, /checklist\[3\]\.title/);
  assert.match(errors, /checklist\[3\]\.sourceId: unknown source/);
  assert.match(errors, /checklist\[3\]\.evidence: must be a live official source/);
  assert.match(validatePack({ ...withChecklist(), checklist: {} }).join(), /checklist: array required/);
});

test('legacy fact migration: declared map only, never guessed, new facts win, invalid targets rejected by pack validator', () => {
  const p = makePack();
  p.caseSchema.legacyFacts = { members: { map: { false: { withMembers: false }, true: { withMembers: null } } } };
  assert.deepEqual(validatePack(p), []);
  const { withMembers, ...rest } = fullCase();
  assert.deepEqual(migrateLegacyFacts({ ...rest, members: false }, p.caseSchema), { value: { ...rest, withMembers: false }, migrated: ['members'] });
  assert.equal(migrateLegacyFacts({ ...rest, members: true }, p.caseSchema).value.withMembers, null);
  assert.equal(migrateLegacyFacts({ ...rest, members: true, withMembers: true }, p.caseSchema).value.withMembers, true);
  assert.deepEqual(migrateLegacyFacts({ ...rest, members: 'maybe' }, p.caseSchema).migrated, []);
  assert.deepEqual(migrateLegacyFacts(null, p.caseSchema), { value: null, migrated: [] });
  assert.deepEqual(migrateLegacyFacts({ a: 1 }, makePack().caseSchema), { value: { a: 1 }, migrated: [] });
  p.caseSchema.legacyFacts = { location: { map: { x: { holds: 'banana', nope: 1 } } } };
  const errs = validatePack(p).join();
  assert.match(errs, /legacyFacts\.location: still a current fact/);
  assert.match(errs, /map\.x\.holds/);
  assert.match(errs, /map\.x\.nope/);
});

test('describeCondition / describeFactValue use pack labels; fall back to raw names; no internal codes', () => {
  const schema = { facts: { loc: { type: 'enum', label: 'Location', values: ['in', 'out', 'unknown'], valueLabels: { in: 'inside', unknown: 'not recorded yet' } }, fam: { type: 'boolean', nullable: true, label: 'Family now' } } };
  assert.equal(describeCondition(schema, { fact: 'loc', op: 'eq', value: 'in' }), 'Location is inside');
  assert.equal(describeCondition(schema, { fact: 'loc', op: 'in', value: ['in', 'out'] }), 'Location is one of inside, out');
  assert.equal(describeCondition(schema, { fact: 'fam', op: 'eq', value: true }), 'Family now is yes');
  assert.equal(describeCondition(schema, { fact: 'raw', op: 'neq', value: false }), 'raw is not no');
  assert.equal(describeCondition(schema, { fact: 'raw', op: 'weird', value: 1 }), 'raw weird 1');
  assert.equal(describeFactValue(schema, 'loc', 'unknown'), 'Location: not recorded yet');
  assert.equal(describeFactValue(schema, 'fam', null), 'Family now: not recorded yet');
  assert.equal(factLabel(null, 'x'), 'x');
});
