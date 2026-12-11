// Universities (D-056): links only. Validation, backwards compatibility, display lines, forbidden words, URLs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validateCase, validatePack, validatePackUniversities, validateUniversitiesRecord, universitiesView, universitiesLine, UNIVERSITY_STATUSES, MAX_UNIVERSITIES } from '../index.js';
import { buildDesk } from '../../domain/desk-model.js';
import { saveCaseFacts, readStoredCase, salvageEnvelope } from '../../resolvers/impact-core.js';
import { SAMPLE_CASES } from '../../resolvers/sample-core.js';
import { pack, samples } from '../../resolvers/__tests__/helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const opts = { packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist ?? [], universities: pack.universities };
const base = () => structuredClone(samples.cases.find((c) => c.requestKey === 'ADV-5').facts);
const FORBIDDEN = /\b(chance|chances|likely|likelihood|probability|probable|score|scores|scored|rank|ranks|ranked|ranking|rankings|best|top|prediction|predict|eligible|guarantee|approved|refused)\b/i;

// The Group of Eight, as listed on go8.edu.au/about (read 2026-12-12), and each university's own domain.
const GO8 = {
  anu: ['Australian National University', 'anu.edu.au'],
  melbourne: ['The University of Melbourne', 'unimelb.edu.au'],
  sydney: ['The University of Sydney', 'sydney.edu.au'],
  unsw: ['UNSW Sydney', 'unsw.edu.au'],
  queensland: ['The University of Queensland', 'uq.edu.au'],
  monash: ['Monash University', 'monash.edu'],
  uwa: ['The University of Western Australia', 'uwa.edu.au'],
  adelaide: ['Adelaide University', 'adelaide.edu.au'],
};

test('the pack lists exactly the eight Group of Eight universities, valid as pack data', () => {
  assert.deepEqual(validatePack(pack), []);
  assert.equal(pack.universities.length, 8);
  assert.deepEqual(pack.universities.map((u) => u.id).sort(), Object.keys(GO8).sort());
  for (const u of pack.universities) {
    assert.equal(u.name, GO8[u.id][0]);
    assert.deepEqual(Object.keys(u).sort(), ['admissionsUrl', 'id', 'name', 'verifiedAt']);
  }
});

test('every admissions URL is https and on that university\'s own domain, with a verification date', () => {
  for (const u of pack.universities) {
    const url = new URL(u.admissionsUrl);
    assert.equal(url.protocol, 'https:', u.id);
    const domain = GO8[u.id][1];
    assert.ok(url.hostname === domain || url.hostname.endsWith(`.${domain}`), `${u.id}: ${url.hostname} is not on ${domain}`);
    assert.equal(url.username + url.password, '', `${u.id}: no credentials in the URL`);
    assert.match(u.verifiedAt, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('university pages are links only: none is an allowed egress host and the manifest has no new remote', () => {
  const manifest = readFileSync(path.join(here, '..', '..', '..', 'manifest.yml'), 'utf8');
  assert.deepEqual(pack.allowedHosts, ['immi.homeaffairs.gov.au']);
  for (const u of pack.universities) assert.ok(!manifest.includes(new URL(u.admissionsUrl).hostname), `${u.id} host must not be in the manifest`);
});

test('pack validation refuses bad university data', () => {
  assert.deepEqual(validatePackUniversities(undefined), []);
  const u = pack.universities[0];
  assert.ok(validatePackUniversities([{ ...u, admissionsUrl: 'http://study.anu.edu.au/x' }]).some((e) => e.includes('https')));
  assert.ok(validatePackUniversities([{ ...u, extra: 1 }]).some((e) => e.includes('unknown field')));
  assert.ok(validatePackUniversities([u, u]).some((e) => e.includes('duplicate')));
  assert.ok(validatePackUniversities([{ ...u, verifiedAt: 'yesterday' }]).length);
  assert.ok(validatePackUniversities(new Array(9).fill(0).map((_, i) => ({ ...u, id: `uni-${i}` }))).some((e) => e.includes('at most')));
});

test('case validation accepts valid universities and keeps only id and status', () => {
  const rec = { ...base(), universities: [{ id: 'sydney', status: 'applied' }, { id: 'monash', status: 'considering' }] };
  const v = validateCase(rec, opts);
  assert.equal(v.ok, true, v.errors.join(';'));
  assert.deepEqual(v.value.universities, rec.universities);
  assert.deepEqual(UNIVERSITY_STATUSES, ['considering', 'applied']);
});

test('case validation refuses unknown ids, unknown statuses, free text, duplicates, extra keys and more than 8 entries', () => {
  const bad = (universities) => validateCase({ ...base(), universities }, opts);
  assert.equal(bad([{ id: 'harvard', status: 'applied' }]).ok, false);
  assert.equal(bad([{ id: 'sydney', status: 'accepted' }]).ok, false);
  assert.equal(bad([{ id: 'sydney', status: 'applied', note: 'free text' }]).ok, false);
  assert.equal(bad([{ id: 'sydney', status: 'applied' }, { id: 'sydney', status: 'considering' }]).ok, false);
  assert.equal(bad([{ id: 'sydney' }]).ok, false);
  assert.equal(bad(['sydney']).ok, false);
  assert.equal(bad('sydney').ok, false);
  assert.equal(bad(new Array(9).fill({ id: 'sydney', status: 'applied' })).ok, false);
  assert.ok(validateUniversitiesRecord(new Array(9).fill({ id: 'sydney', status: 'applied' }), pack.universities).some((e) => e.includes(`at most ${MAX_UNIVERSITIES}`)));
  // a pack without a university list does not accept the field
  assert.equal(validateCase({ ...base(), universities: [] }, { ...opts, universities: null }).ok, false);
  // eight distinct entries is the maximum and is fine
  assert.equal(bad(pack.universities.map((u) => ({ id: u.id, status: 'considering' }))).ok, true);
});

test('old cases without the field behave exactly as before (regression)', () => {
  for (const c of samples.cases) {
    const v = validateCase(c.facts, opts);
    assert.equal(v.ok, true, c.requestKey);
    assert.equal('universities' in v.value, false, 'no field is added');
    assert.deepEqual(v.value, validateCase(c.facts, { ...opts, universities: null }).value, 'same result with or without a university list');
  }
  assert.deepEqual(universitiesView(undefined, pack.universities), []);
  assert.equal(universitiesLine([]), null);
});

test('rendering line: exact wording, pack order, nothing for an empty case', () => {
  const view = universitiesView([{ id: 'monash', status: 'considering' }, { id: 'sydney', status: 'applied' }], pack.universities);
  assert.deepEqual(view.map((u) => u.id), ['sydney', 'monash']);
  assert.equal(universitiesLine(view), 'Universities on this case: The University of Sydney (applied), Monash University (considering). Check each official admissions page.');
  assert.deepEqual(view.map((u) => u.url), [pack.universities.find((u) => u.id === 'sydney').admissionsUrl, pack.universities.find((u) => u.id === 'monash').admissionsUrl]);
  assert.equal(universitiesLine(universitiesView([], pack.universities)), null);
  // an id that left the pack list is not shown
  assert.deepEqual(universitiesView([{ id: 'gone', status: 'applied' }], pack.universities), []);
});

test('the desk model carries the line and links per case, nothing when empty, and no new column data', () => {
  const cases = samples.cases.map((c) => ({ requestKey: c.requestKey, facts: c.facts }));
  const withUnis = cases.map((c) => (c.requestKey === 'ADV-5' ? { ...c, facts: { ...c.facts, universities: [{ id: 'queensland', status: 'applied' }, { id: 'melbourne', status: 'considering' }] } } : c));
  const desk = buildDesk({ pack, changes: [], sourceStates: {}, cases: withUnis, now: '2026-12-12T00:00:00.000Z' });
  const a5 = desk.cases.find((c) => c.requestKey === 'ADV-5');
  assert.equal(a5.universitiesLine, 'Universities on this case: The University of Melbourne (considering), The University of Queensland (applied). Check each official admissions page.');
  assert.equal(a5.universities.length, 2);
  for (const c of desk.cases.filter((x) => x.requestKey !== 'ADV-5')) { assert.deepEqual(c.universities, []); assert.equal(c.universitiesLine, null); }
  assert.equal(desk.universityOptions.length, 8);
  assert.deepEqual(desk.universityStatuses, ['considering', 'applied']);
  // facts shown and used for matching are unchanged: universities are not a schema fact
  assert.ok(!('universities' in a5.facts));
  assert.equal(a5.score.missingFacts, desk.cases.find((c) => c.requestKey === 'ADV-5').score.missingFacts);
});

test('no scores, rankings or outcome words in any new string', () => {
  const strings = [
    universitiesLine(universitiesView(pack.universities.map((u) => ({ id: u.id, status: 'applied' })), pack.universities)),
    universitiesLine(universitiesView(pack.universities.map((u) => ({ id: u.id, status: 'considering' })), pack.universities)),
    ...pack.universities.map((u) => u.name),
    ...SAMPLE_CASES.flatMap((s) => (s.facts.universities ?? []).map((e) => `${e.id} ${e.status}`)),
  ];
  const ui = readFileSync(path.join(here, '..', '..', 'frontend', 'desk.jsx'), 'utf8').split(/\r?\n/).filter((l) => /niversit/.test(l) && !l.trim().startsWith('//'));
  assert.ok(ui.length > 5, 'the UI mentions universities');
  for (const s of [...strings, ...ui]) assert.doesNotMatch(s, FORBIDDEN, s);
  const mod = readFileSync(path.join(here, '..', 'universities.js'), 'utf8').split(/\r?\n/).filter((l) => /`|'[A-Z]/.test(l) && !l.trim().startsWith('//'));
  for (const s of mod.filter((l) => /Universities on this case|Check each/.test(l))) assert.doesNotMatch(s, FORBIDDEN);
});

test('saving other facts keeps stored universities; sending the field replaces or clears it', async () => {
  const store = (initial) => {
    const m = new Map(Object.entries(initial));
    return { m, getProperty: async (k) => (m.has(k) ? { ok: true, status: 200, value: structuredClone(m.get(k)) } : { ok: false, status: 404, value: null }),
      putProperty: async (k, v) => { m.set(k, structuredClone(v)); return { ok: true, status: 200 }; } };
  };
  const { pack: _p, label, checklist, ...plain } = base();
  const stored = { ...base(), universities: [{ id: 'sydney', status: 'applied' }] };
  const s = store({ 'ADV-5': stored });
  const keep = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: { ...plain, familyJoinLater: false }, ...s });
  assert.equal(keep.saved, true);
  assert.deepEqual(s.m.get('ADV-5').universities, [{ id: 'sydney', status: 'applied' }]);
  const replace = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: { ...plain, universities: [{ id: 'uwa', status: 'considering' }] }, ...s });
  assert.equal(replace.saved, true);
  assert.deepEqual(s.m.get('ADV-5').universities, [{ id: 'uwa', status: 'considering' }]);
  const clear = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: { ...plain, universities: [] }, ...s });
  assert.equal(clear.saved, true);
  assert.deepEqual(s.m.get('ADV-5').universities, []);
  const refuse = await saveCaseFacts({ pack, projectKey: 'ADV', requestKey: 'ADV-5', facts: { ...plain, universities: [{ id: 'nope', status: 'applied' }] }, ...s });
  assert.equal(refuse.error, 'Invalid case facts');
  assert.deepEqual(s.m.get('ADV-5').universities, [], 'a refused save changes nothing');
  assert.deepEqual(readStoredCase(pack, stored).universities, [{ id: 'sydney', status: 'applied' }]);
  assert.deepEqual(salvageEnvelope(pack, { ...stored, familyJoinLater: 'maybe' }).universities, [{ id: 'sydney', status: 'applied' }]);
});

test('the in-app sample loader cases carry valid universities (SAMPLE DATA)', () => {
  for (const s of SAMPLE_CASES) {
    assert.equal(s.facts.label, 'SAMPLE DATA');
    const v = validateCase(s.facts, opts);
    assert.equal(v.ok, true, `${s.slot}: ${v.errors?.join(';')}`);
    assert.ok(v.value.universities.length >= 1);
  }
});
