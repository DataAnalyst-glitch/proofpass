import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, evaluateLeaf, validateCondition, isUnknownValue, factsUsed, UNKNOWN, OPERATORS } from '../conditions.js';

const U = UNKNOWN;

test('isUnknownValue: undefined, null and "unknown" only', () => {
  assert.equal(isUnknownValue(undefined), true);
  assert.equal(isUnknownValue(null), true);
  assert.equal(isUnknownValue('unknown'), true);
  for (const v of [false, 0, '', 'x', true]) assert.equal(isUnknownValue(v), false);
});

// Truth table per operator: [op, value, actual, expected]
const TABLE = [
  ['eq', 'a', 'a', true], ['eq', 'a', 'b', false], ['eq', true, true, true], ['eq', true, false, false], ['eq', 1, '1', false],
  ['neq', 'a', 'a', false], ['neq', 'a', 'b', true], ['neq', false, true, true],
  ['in', ['a', 'b'], 'a', true], ['in', ['a', 'b'], 'c', false],
  ['not_in', ['a', 'b'], 'a', false], ['not_in', ['a', 'b'], 'c', true],
  ['lt', '2030-05', '2030-04', true], ['lt', '2030-05', '2030-05', false], ['lt', '2030-05', '2030-06', false],
  ['lte', '2030-05', '2030-05', true], ['lte', '2030-05', '2030-06', false],
  ['gt', '2030-05', '2030-06', true], ['gt', '2030-05', '2030-05', false], ['gt', 3, 4, true],
  ['gte', '2030-05', '2030-05', true], ['gte', '2030-05', '2030-04', false],
  ['lt', 5, '4', false], // type mismatch never matches
];

for (const [op, value, actual, expected] of TABLE) {
  test(`leaf ${op} ${JSON.stringify(value)} vs ${JSON.stringify(actual)} -> ${expected}`, () => {
    assert.equal(evaluateLeaf({ fact: 'f', op, value }, { f: actual }), expected);
  });
}

for (const op of OPERATORS) {
  for (const actual of [undefined, null, 'unknown']) {
    test(`leaf ${op} with unknown actual ${String(actual)} -> unknown`, () => {
      const value = op === 'in' || op === 'not_in' ? ['x'] : 'x';
      assert.equal(evaluateLeaf({ fact: 'f', op, value }, actual === undefined ? {} : { f: actual }), U);
    });
  }
}

test('evaluateLeaf throws on an unknown operator', () => {
  assert.throws(() => evaluateLeaf({ fact: 'f', op: 'regex', value: 'x' }, { f: 'x' }));
});

// Kleene truth tables for all / any
const T = { fact: 't', op: 'eq', value: true };
const F = { fact: 't', op: 'eq', value: false };
const N = { fact: 'missing', op: 'eq', value: true };
const facts = { t: true };
const leafFor = { true: T, false: F, unknown: N };
const VALS = [true, false, U];
const kAll = (a, b) => (a === false || b === false ? false : a === U || b === U ? U : true);
const kAny = (a, b) => (a === true || b === true ? true : a === U || b === U ? U : false);

for (const a of VALS) {
  for (const b of VALS) {
    test(`all(${a}, ${b}) = ${kAll(a, b)}; any(${a}, ${b}) = ${kAny(a, b)}`, () => {
      assert.equal(evaluate({ all: [leafFor[a], leafFor[b]] }, facts).result, kAll(a, b));
      assert.equal(evaluate({ any: [leafFor[a], leafFor[b]] }, facts).result, kAny(a, b));
    });
  }
}

test('evaluate lists matched, unknown and failed leaves without short-circuit', () => {
  const r = evaluate({ all: [F, T, N] }, facts);
  assert.equal(r.result, false);
  assert.equal(r.matched.length, 1);
  assert.equal(r.unknown.length, 1);
  assert.equal(r.failed.length, 1);
  assert.equal(r.unknown[0].fact, 'missing');
  assert.equal(r.unknown[0].actual, null);
  assert.equal(r.matched[0].actual, true);
});

test('nested groups', () => {
  const node = { any: [{ all: [T, N] }, { all: [T, T] }] };
  assert.equal(evaluate(node, facts).result, true);
  assert.equal(evaluate({ any: [{ all: [T, N] }, F] }, facts).result, U);
  assert.equal(evaluate({ all: [{ any: [F, F] }, N] }, facts).result, false);
});

test('evaluate rejects malformed nodes', () => {
  assert.throws(() => evaluate({ none: [] }, facts));
  assert.throws(() => evaluate(null, facts));
});

test('validateCondition: valid trees', () => {
  assert.deepEqual(validateCondition({ all: [T, { any: [{ fact: 'x', op: 'in', value: ['a'] }] }] }), []);
  assert.deepEqual(validateCondition({ fact: 'm', op: 'gte', value: '2030-01' }), []);
});

test('validateCondition: invalid trees', () => {
  const bad = [
    null, [], 'x',
    { all: [] }, { all: T }, { all: [T], any: [T] },
    { fact: 'x', op: 'like', value: 'a' },
    { fact: '', op: 'eq', value: 'a' },
    { fact: 'x', op: 'in', value: 'a' },
    { fact: 'x', op: 'in', value: [] },
    { fact: 'x', op: 'in', value: [{}] },
    { fact: 'x', op: 'eq', value: ['a'] },
    { fact: 'x', op: 'eq', value: null },
    { fact: 'x', op: 'gt', value: true },
    { fact: 'x', op: 'eq', value: 'a', code: 'evil()' },
  ];
  for (const b of bad) assert.ok(validateCondition(b).length > 0, JSON.stringify(b));
});

test('factsUsed collects unique facts', () => {
  assert.deepEqual(factsUsed({ all: [T, F, N] }).sort(), ['missing', 't']);
});
