import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCase, validateFactSchema, unknownCase } from '../case.js';
import { makePack, fullCase } from './fixture.js';

const pack = makePack();
const opts = { packId: pack.packId, caseSchema: pack.caseSchema };

test('valid case passes and returns a clean copy', () => {
  const r = validateCase(fullCase(), opts);
  assert.equal(r.ok, true, r.errors.join());
  assert.deepEqual(Object.keys(r.value), ['pack', 'label', 'location', 'holds', 'withMembers', 'startMonth']);
});

test('unknown values are valid', () => {
  const r = validateCase(fullCase({ location: 'unknown', holds: 'unknown', withMembers: null, startMonth: null }), opts);
  assert.equal(r.ok, true, r.errors.join());
});

test('label is optional, may be null, otherwise only SAMPLE DATA', () => {
  const { label, ...noLabel } = fullCase();
  assert.equal(validateCase(noLabel, opts).ok, true);
  assert.equal(validateCase(fullCase({ label: null }), opts).ok, true);
  assert.equal(validateCase(fullCase({ label: 'REAL' }), opts).ok, false);
});

test('rejects wrong pack, missing facts, bad enums, bad booleans, bad months', () => {
  const cases = [
    fullCase({ pack: 'OTHER' }),
    fullCase({ location: 'moon' }),
    fullCase({ withMembers: 'yes' }),
    fullCase({ startMonth: '2030-13' }),
    fullCase({ startMonth: '2030-1' }),
    fullCase({ startMonth: 202901 }),
  ];
  for (const c of cases) assert.equal(validateCase(c, opts).ok, false, JSON.stringify(c));
  const { holds, ...missing } = fullCase();
  const r = validateCase(missing, opts);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(), /holds: required/);
});

test('rejects personal-data keys with an explicit reason', () => {
  for (const key of ['name', 'studentName', 'email', 'dob', 'dateOfBirth', 'passportNumber', 'phone', 'bankBalance', 'fundsAmount', 'accountId', 'address']) {
    const r = validateCase(fullCase({ [key]: 'x' }), opts);
    assert.equal(r.ok, false, key);
    assert.match(r.errors.join(), /personal data is not collected/, key);
  }
});

test('rejects any extra key', () => {
  const r = validateCase(fullCase({ notes: 'free text' }), opts);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(), /notes: unknown field/);
});

test('rejects non-objects', () => {
  for (const v of [null, undefined, 'x', 1, []]) assert.equal(validateCase(v, opts).ok, false);
});

test('rejects non-nullable null', () => {
  const schema = { facts: { flag: { type: 'boolean', nullable: false } } };
  assert.equal(validateCase({ pack: 'P', flag: null }, { packId: 'P', caseSchema: schema }).ok, false);
  assert.equal(validateCase({ pack: 'P', flag: true }, { packId: 'P', caseSchema: schema }).ok, true);
});

test('rejects oversized records', () => {
  const schema = { facts: { big: { type: 'enum', values: ['x'.repeat(3000)] } } };
  const r = validateCase({ pack: 'P', big: 'x'.repeat(3000) }, { packId: 'P', caseSchema: schema });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(), /too large/);
});

test('validateFactSchema flags reserved, PII-like and malformed facts', () => {
  assert.deepEqual(validateFactSchema(pack.caseSchema), []);
  assert.ok(validateFactSchema(null).length);
  assert.ok(validateFactSchema({ facts: { pack: { type: 'enum', values: ['a'] } } }).length);
  assert.ok(validateFactSchema({ facts: { email: { type: 'enum', values: ['a'] } } }).length);
  assert.ok(validateFactSchema({ facts: { x: { type: 'enum', values: [] } } }).length);
  assert.ok(validateFactSchema({ facts: { x: { type: 'boolean' } } }).length);
  assert.ok(validateFactSchema({ facts: { x: { type: 'text' } } }).length);
});

test('unknownCase sets every fact to its unknown value', () => {
  assert.deepEqual(unknownCase(opts), { pack: 'XX-TEST', location: 'unknown', holds: 'unknown', withMembers: null, startMonth: null });
});

test('inherited property names are unknown fields; key-count cap applies first', () => {
  for (const key of ['toString', 'constructor', 'hasOwnProperty']) {
    const r = validateCase(fullCase({ [key]: 'x' }), opts);
    assert.equal(r.ok, false, key);
  }
  const many = fullCase();
  for (let i = 0; i < 40; i += 1) many[`k${i}`] = 1;
  assert.deepEqual(validateCase(many, opts).errors, ['case: too large or too many fields']);
});
