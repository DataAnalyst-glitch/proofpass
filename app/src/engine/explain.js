// Plain-language text for conditions and facts, from the pack's own labels. Pure, generic.
// Used by the desk and by Rovo actions so the agent can explain without internal codes.

const valueText = (def, v) => {
  if (v === null || v === undefined || v === 'unknown') return def?.valueLabels?.unknown ?? 'not recorded yet';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  return def?.valueLabels?.[v] ?? String(v);
};

export const factLabel = (caseSchema, fact) => caseSchema?.facts?.[fact]?.label ?? fact;

const OPS = { eq: 'is', neq: 'is not', in: 'is one of', not_in: 'is not one of', lt: 'is before', lte: 'is on or before', gt: 'is after', gte: 'is on or after' };

// leaf := { fact, op, value } (as returned in matchedConditions / unknown entries)
export const describeCondition = (caseSchema, leaf) => {
  const def = caseSchema?.facts?.[leaf.fact];
  const value = Array.isArray(leaf.value) ? leaf.value.map((v) => valueText(def, v)).join(', ') : valueText(def, leaf.value);
  return `${factLabel(caseSchema, leaf.fact)} ${OPS[leaf.op] ?? leaf.op} ${value}`;
};

export const describeFactValue = (caseSchema, fact, value) => `${factLabel(caseSchema, fact)}: ${valueText(caseSchema?.facts?.[fact], value)}`;
