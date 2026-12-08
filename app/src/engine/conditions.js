// Condition evaluation with three-valued logic (true | false | 'unknown'). Pure, generic.
// Grammar (explicit operators only, no expressions, no code):
//   node := { all: node[] } | { any: node[] } | leaf
//   leaf := { fact: string, op: OPERATOR, value: scalar | scalar[] }
// A fact whose value is undefined, null or the string 'unknown' is UNKNOWN: any leaf on it
// evaluates to 'unknown' (never guessed). all/any use Kleene logic:
//   all: false if any child is false, else unknown if any is unknown, else true
//   any: true if any child is true, else unknown if any is unknown, else false

export const UNKNOWN = 'unknown';

export const OPERATORS = Object.freeze(['eq', 'neq', 'in', 'not_in', 'lt', 'lte', 'gt', 'gte']);
const LIST_OPS = new Set(['in', 'not_in']);
const ORDER_OPS = new Set(['lt', 'lte', 'gt', 'gte']);

export const isUnknownValue = (v) => v === undefined || v === null || v === UNKNOWN;

const isScalar = (v) => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));

export const isLeaf = (node) => node !== null && typeof node === 'object' && typeof node.fact === 'string' && 'op' in node;

// Structural validation of a condition tree. Returns a list of error strings (empty = valid).
export const validateCondition = (node, path = 'appliesWhen') => {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) return [`${path}: must be an object`];
  const keys = Object.keys(node);
  if ('all' in node || 'any' in node) {
    const k = 'all' in node ? 'all' : 'any';
    if (keys.length !== 1) return [`${path}: a group must have exactly one key (all or any)`];
    if (!Array.isArray(node[k]) || node[k].length === 0) return [`${path}.${k}: must be a non-empty array`];
    return node[k].flatMap((child, i) => validateCondition(child, `${path}.${k}[${i}]`));
  }
  const errors = [];
  const extra = keys.filter((k) => !['fact', 'op', 'value'].includes(k));
  if (extra.length) errors.push(`${path}: unexpected keys ${extra.join(',')}`);
  if (typeof node.fact !== 'string' || node.fact.length === 0) errors.push(`${path}.fact: required string`);
  if (!OPERATORS.includes(node.op)) errors.push(`${path}.op: unknown operator ${JSON.stringify(node.op)}`);
  if (LIST_OPS.has(node.op)) {
    if (!Array.isArray(node.value) || node.value.length === 0 || !node.value.every(isScalar)) {
      errors.push(`${path}.value: ${node.op} needs a non-empty array of scalars`);
    }
  } else if (!isScalar(node.value)) {
    errors.push(`${path}.value: ${node.op} needs a scalar`);
  }
  if (ORDER_OPS.has(node.op) && typeof node.value === 'boolean') errors.push(`${path}.value: ${node.op} cannot compare booleans`);
  return errors;
};

const compare = (op, actual, expected) => {
  if (typeof actual !== typeof expected) return false;
  switch (op) {
    case 'lt': return actual < expected;
    case 'lte': return actual <= expected;
    case 'gt': return actual > expected;
    case 'gte': return actual >= expected;
    default: throw new Error(`not an order operator: ${op}`);
  }
};

export const evaluateLeaf = (leaf, facts) => {
  const actual = facts ? facts[leaf.fact] : undefined;
  if (isUnknownValue(actual)) return UNKNOWN;
  switch (leaf.op) {
    case 'eq': return actual === leaf.value;
    case 'neq': return actual !== leaf.value;
    case 'in': return leaf.value.includes(actual);
    case 'not_in': return !leaf.value.includes(actual);
    case 'lt': case 'lte': case 'gt': case 'gte': return compare(leaf.op, actual, leaf.value);
    default: throw new Error(`unknown operator: ${leaf.op}`);
  }
};

// Returns { result, matched: leaf[], unknown: leaf[], failed: leaf[] } with every leaf visited
// (no short-circuit) so explanations list all conditions.
export const evaluate = (node, facts) => {
  if (isLeaf(node)) {
    const result = evaluateLeaf(node, facts);
    const entry = { fact: node.fact, op: node.op, value: node.value, actual: facts ? facts[node.fact] ?? null : null };
    return {
      result,
      matched: result === true ? [entry] : [],
      unknown: result === UNKNOWN ? [entry] : [],
      failed: result === false ? [entry] : [],
    };
  }
  const kind = Array.isArray(node?.all) ? 'all' : Array.isArray(node?.any) ? 'any' : null;
  if (!kind) throw new Error('invalid condition node');
  const parts = node[kind].map((child) => evaluate(child, facts));
  const results = parts.map((p) => p.result);
  let result;
  if (kind === 'all') result = results.includes(false) ? false : results.includes(UNKNOWN) ? UNKNOWN : true;
  else result = results.includes(true) ? true : results.includes(UNKNOWN) ? UNKNOWN : false;
  return {
    result,
    matched: parts.flatMap((p) => p.matched),
    unknown: parts.flatMap((p) => p.unknown),
    failed: parts.flatMap((p) => p.failed),
  };
};

export const factsUsed = (node) =>
  isLeaf(node) ? [node.fact] : [...new Set((node.all ?? node.any ?? []).flatMap(factsUsed))];
