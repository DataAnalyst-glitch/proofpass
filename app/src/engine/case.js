// Case facts validator. Pure, generic: the allowed facts come from the pack's caseSchema.
// Case facts live ONLY in a Jira issue entity property on the request (D-009, D-014);
// this module never stores anything.
//
// caseSchema.facts[name] := { type: 'enum', values: string[] }        ('unknown' allowed if listed)
//                         | { type: 'boolean', nullable: true|false }  (null = unknown)
//                         | { type: 'month', nullable: true|false }    ('YYYY-MM', null = unknown)
// Record := { pack, label?, checklist?, universities?, <every fact in schema> }. Any other key is rejected (privacy by not collecting).
// checklist (optional) := { [itemId from pack.checklist]: { status, updatedAt, verifiedAt } } - statuses only, never
// document contents (validated by checklist.js).
// universities (optional, D-056) := [{ id (from pack.universities), status: considering|applied }], max 8, enums only.

export const ALLOWED_LABELS = Object.freeze(['SAMPLE DATA']);
import { validateChecklistRecord } from './checklist.js';
import { validateUniversitiesRecord } from './universities.js';

const ENVELOPE_KEYS = ['pack', 'label', 'checklist', 'universities'];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
// Keys that could carry personal or identity data. Rejected with an explicit reason.
const PII_KEY = /name|email|mail|phone|mobile|address|dob|birth|passport|account|bank|money|amount|fund|salary|income|nationality|gender|photo|signature|tfn|ssn/i;
export const MAX_RECORD_BYTES = 4096;
export const MAX_KEYS = 32;

export const validateFactSchema = (caseSchema) => {
  const errors = [];
  const facts = caseSchema?.facts;
  if (!facts || typeof facts !== 'object' || Array.isArray(facts)) return ['caseSchema.facts: required object'];
  for (const [name, def] of Object.entries(facts)) {
    if (ENVELOPE_KEYS.includes(name)) errors.push(`caseSchema.facts.${name}: reserved name`);
    if (PII_KEY.test(name)) errors.push(`caseSchema.facts.${name}: looks like a personal-data field`);
    if (def?.type === 'enum') {
      if (!Array.isArray(def.values) || def.values.length === 0 || !def.values.every((v) => typeof v === 'string')) {
        errors.push(`caseSchema.facts.${name}.values: non-empty string array required`);
      }
    } else if (def?.type === 'boolean' || def?.type === 'month') {
      if (typeof def.nullable !== 'boolean') errors.push(`caseSchema.facts.${name}.nullable: boolean required`);
    } else errors.push(`caseSchema.facts.${name}.type: must be enum, boolean or month`);
  }
  return errors;
};

const checkFact = (name, def, v) => {
  if (def.type === 'enum') return def.values.includes(v) ? null : `${name}: must be one of ${def.values.join('|')}`;
  if (v === null) return def.nullable ? null : `${name}: null not allowed`;
  if (def.type === 'boolean') return typeof v === 'boolean' ? null : `${name}: must be true, false or null`;
  if (def.type === 'month') return typeof v === 'string' && MONTH.test(v) ? null : `${name}: must be YYYY-MM or null`;
  return `${name}: unsupported type`;
};

// Returns { ok, errors[], value } where value is a clean copy containing only allowed keys.
// opts.checklistItems: the pack's checklist items (required to accept a `checklist` key).
// opts.universities: the pack's university list (required to accept a `universities` key).
export const validateCase = (record, { packId, caseSchema, checklistItems = null, universities = null }) => {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return { ok: false, errors: ['case: must be an object'], value: null };
  // Size/key-count limits first, so a huge invalid payload is refused before any per-key work.
  const keyCount = Object.keys(record).length;
  if (keyCount > MAX_KEYS || Buffer.byteLength(JSON.stringify(record), 'utf8') > MAX_RECORD_BYTES) {
    return { ok: false, errors: ['case: too large or too many fields'], value: null };
  }
  const errors = [];
  const facts = caseSchema.facts;
  for (const key of Object.keys(record)) {
    if (PII_KEY.test(key)) errors.push(`${key}: personal data is not collected`);
    else if (!ENVELOPE_KEYS.includes(key) && !Object.hasOwn(facts, key)) errors.push(`${key}: unknown field`);
  }
  if (record.pack !== packId) errors.push(`pack: must be ${packId}`);
  if ('label' in record && record.label !== null && !ALLOWED_LABELS.includes(record.label)) {
    errors.push(`label: must be one of ${ALLOWED_LABELS.join('|')} or null`);
  }
  if ('checklist' in record) {
    if (!Array.isArray(checklistItems)) errors.push('checklist: not supported by this pack');
    else errors.push(...validateChecklistRecord(record.checklist, checklistItems));
  }
  if ('universities' in record) errors.push(...validateUniversitiesRecord(record.universities, universities));
  for (const [name, def] of Object.entries(facts)) {
    if (!(name in record)) { errors.push(`${name}: required (use the unknown value if not known)`); continue; }
    const e = checkFact(name, def, record[name]);
    if (e) errors.push(e);
  }
  if (errors.length) return { ok: false, errors, value: null };
  const value = { pack: record.pack, ...('label' in record ? { label: record.label } : {}) };
  for (const name of Object.keys(facts)) value[name] = record[name];
  if ('checklist' in record) value.checklist = structuredClone(record.checklist);
  if ('universities' in record) value.universities = structuredClone(record.universities);
  return { ok: true, errors: [], value };
};

// A record with every fact unknown: used when a request has no case property yet.
export const unknownCase = ({ packId, caseSchema }) => {
  const value = { pack: packId };
  for (const [name, def] of Object.entries(caseSchema.facts)) value[name] = def.type === 'enum' ? 'unknown' : null;
  return value;
};

// Legacy fact migration declared by the pack (caseSchema.legacyFacts), e.g. one fact split into two.
// legacyFacts[oldName] := { map: { [String(oldValue)]: { newFact: value, ... } } }. A value that is not in
// the map is left alone (the record then fails validation as an unknown field: never guessed).
// New facts already present in the record win over migrated values. Returns { value, migrated[] }.
export const migrateLegacyFacts = (record, caseSchema) => {
  const legacy = caseSchema?.legacyFacts;
  if (!legacy || record === null || typeof record !== 'object' || Array.isArray(record)) return { value: record, migrated: [] };
  const value = { ...record };
  const migrated = [];
  for (const [oldName, def] of Object.entries(legacy)) {
    if (!Object.hasOwn(value, oldName)) continue;
    const mapped = def?.map?.[String(value[oldName])];
    if (!mapped) continue;
    delete value[oldName];
    for (const [k, v] of Object.entries(mapped)) if (!Object.hasOwn(value, k)) value[k] = v;
    migrated.push(oldName);
  }
  return { value, migrated };
};
