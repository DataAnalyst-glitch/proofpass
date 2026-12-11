// Universities (D-056): the counsellor records which Group of Eight universities a student is considering or has
// applied to. LINKS ONLY: ProofPass never fetches a university site, never scores or ranks, never predicts an outcome.
// The list is pack data (pack.universities); a case holds only { id, status } pairs (enums, no free text).

export const UNIVERSITY_STATUSES = Object.freeze(['considering', 'applied']);
export const STATUS_TEXT = Object.freeze({ considering: 'considering', applied: 'applied' });
export const MAX_UNIVERSITIES = 8;
const ID = /^[a-z][a-z0-9-]{1,31}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isHttpsUrl = (u) => {
  try { return new URL(u).protocol === 'https:'; } catch { return false; }
};

// Pack side: exactly the data the UI needs. Returns error strings (empty = valid).
export const validatePackUniversities = (list) => {
  if (list === undefined) return [];
  if (!Array.isArray(list)) return ['universities: array required'];
  const errors = [];
  if (list.length > MAX_UNIVERSITIES) errors.push(`universities: at most ${MAX_UNIVERSITIES}`);
  const seen = new Set();
  list.forEach((u, i) => {
    const p = `universities[${i}]`;
    if (!u || typeof u !== 'object' || Array.isArray(u)) { errors.push(`${p}: object required`); return; }
    const extra = Object.keys(u).filter((k) => !['id', 'name', 'admissionsUrl', 'verifiedAt'].includes(k));
    if (extra.length) errors.push(`${p}: unknown field(s) ${extra.join(', ')}`);
    if (!ID.test(u.id ?? '')) errors.push(`${p}.id: lowercase id required`);
    else if (seen.has(u.id)) errors.push(`${p}.id: duplicate ${u.id}`);
    else seen.add(u.id);
    if (typeof u.name !== 'string' || !u.name.trim() || u.name.length > 80) errors.push(`${p}.name: required text`);
    if (!isHttpsUrl(u.admissionsUrl)) errors.push(`${p}.admissionsUrl: https URL required`);
    if (!DATE.test(u.verifiedAt ?? '')) errors.push(`${p}.verifiedAt: YYYY-MM-DD required`);
  });
  return errors;
};

// Case side: [{ id, status }]. Unknown ids/statuses, extra keys, duplicates and more than 8 entries are refused.
export const validateUniversitiesRecord = (value, packList) => {
  if (!Array.isArray(packList)) return ['universities: not supported by this pack'];
  if (!Array.isArray(value)) return ['universities: must be an array'];
  if (value.length > MAX_UNIVERSITIES) return [`universities: at most ${MAX_UNIVERSITIES} entries`];
  const ids = new Set(packList.map((u) => u.id));
  const seen = new Set();
  const errors = [];
  value.forEach((e, i) => {
    const p = `universities[${i}]`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) { errors.push(`${p}: must be an object`); return; }
    const extra = Object.keys(e).filter((k) => k !== 'id' && k !== 'status');
    if (extra.length) errors.push(`${p}: only id and status are allowed`);
    if (typeof e.id !== 'string' || !ids.has(e.id)) errors.push(`${p}.id: must be one of the pack universities`);
    else if (seen.has(e.id)) errors.push(`${p}.id: listed twice`);
    else seen.add(e.id);
    if (!UNIVERSITY_STATUSES.includes(e.status)) errors.push(`${p}.status: must be one of ${UNIVERSITY_STATUSES.join('|')}`);
  });
  return errors;
};

// Display model for one case: only entries that still exist in the pack list, in the pack's order. No scores, no ranking.
export const universitiesView = (record, packList) => {
  if (!Array.isArray(record) || !Array.isArray(packList)) return [];
  const byId = new Map(record.map((e) => [e.id, e]));
  return packList.filter((u) => byId.has(u.id)).map((u) => ({
    id: u.id, name: u.name, status: byId.get(u.id).status, statusText: STATUS_TEXT[byId.get(u.id).status], url: u.admissionsUrl,
  }));
};

// The one calm line shown next to a flag. Empty list -> null (nothing is shown).
export const universitiesLine = (view) => (!view?.length ? null
  : `Universities on this case: ${view.map((u) => `${u.name} (${u.statusText})`).join(', ')}. Check each official admissions page.`);
