// Setup v2 (D-052): student voice and deadline alert days. Old (v1) configs keep working.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig, loadConfig, saveConfig, parseAlertDays, validateSignOff, CONFIG_KEY, DEFAULT_CONFIG, GREETINGS } from '../config.js';
import { buildStudentDraft } from '../student-update.js';
import { buildDesk, intakeAlert, compareCases } from '../desk-model.js';
import { makeDeskHandlers } from '../../resolvers/desk-core.js';
import { makeActions } from '../../actions/action-core.js';
import { AGENT_PERMISSION } from '../guard.js';
import { pack, samples, memKvs, clock, okFetch, searchResponse } from '../../resolvers/__tests__/helpers.js';

const v1 = { consultancyName: 'Acme Study Abroad', caseProjectKey: 'STU', taskProjectKey: 'FUP', country: 'AU-500' };

test('a v1 config (no v2 fields) still loads with today\'s behaviour', async () => {
  const kvs = memKvs();
  await kvs.set(CONFIG_KEY, v1);
  const c = await loadConfig(kvs);
  assert.equal(c.saved, true);
  assert.equal(c.signOff, '');
  assert.equal(c.greetingStyle, 'default');
  assert.deepEqual(c.alertDays, [14, 7, 3]);
  assert.deepEqual(DEFAULT_CONFIG.alertDays, [14, 7, 3]);
});

test('alert days: parsed, sorted descending, de-duplicated; invalid input is refused with an honest message', () => {
  assert.deepEqual(parseAlertDays('3, 14,7').days, [14, 7, 3]);
  assert.deepEqual(parseAlertDays([5, 5, 30]).days, [30, 5]);
  assert.deepEqual(parseAlertDays('').days, [14, 7, 3]);
  assert.deepEqual(parseAlertDays(undefined).days, [14, 7, 3]);
  for (const bad of ['0', '61', '1.5', 'abc', '-3', '1,2,3,4', [1, 'x'], '7 days']) assert.equal(parseAlertDays(bad).ok, false, String(bad));
  assert.match(parseAlertDays('0').error, /1 to 60/);
  assert.match(parseAlertDays('1,2,3,4').error, /at most 3/);
});

test('sign-off: one plain line, max 80; markup, links and personal data are refused; default is empty', () => {
  assert.equal(validateSignOff('  Warm regards,   Team Sunrise ').value, 'Warm regards, Team Sunrise');
  assert.equal(validateSignOff(undefined).value, '');
  assert.equal(validateSignOff('').value, '');
  for (const bad of ['<b>Hi</b>', 'see https://x.example', 'www.acme.com', 'a@b.com', 'x'.repeat(81), 'bell\u0007', 'Call 0412 345 678', 5, { a: 1 }]) assert.equal(validateSignOff(bad).ok, false, String(bad));
  assert.equal(validateSignOff('line one\nline two').value, 'line one line two'); // newlines collapse to one line
  assert.equal(validateSignOff('x'.repeat(80)).ok, true);
});

test('greeting: a fixed choice only; free text is refused', () => {
  for (const g of Object.keys(GREETINGS)) assert.equal(validateConfig({ ...v1, greetingStyle: g }).ok, true);
  for (const bad of ['Yo mate,', '<b>', 'constructor', '__proto__', 5]) assert.equal(validateConfig({ ...v1, greetingStyle: bad }).ok, false, String(bad));
});

test('draft text: default is unchanged; greeting and sign-off appear, sign-off before the disclaimer', () => {
  const c = { requestKey: 'STU-1', sampleData: false, receipts: [], checklist: [], studentUpdates: [] };
  const plain = buildStudentDraft({ pack, c }).text;
  assert.equal(buildStudentDraft({ pack, c, greetingStyle: 'default', signOff: '' }).text, plain);
  const t = buildStudentDraft({ pack, c, consultancyName: 'Acme', greetingStyle: 'hi', signOff: 'Warm regards, Team Sunrise' }).text;
  const lines = t.split('\n');
  assert.equal(lines[0], 'From Acme.');
  assert.equal(lines[1], 'Hi there,');
  assert.ok(t.includes('\nWarm regards, Team Sunrise\n'));
  assert.ok(t.indexOf('Warm regards') < t.indexOf('This is an update from your counsellor, not a visa decision.'));
  assert.ok(t.endsWith('This is an update from your counsellor, not a visa decision.'));
  assert.equal(buildStudentDraft({ pack, c, variant: 'simple', greetingStyle: 'dear' }).text.split('\n')[0], 'Dear student,');
});

test('intake alerts: days to the first day of the intake month; level = thresholds crossed; past months have none', () => {
  const now = '2026-12-11T10:00:00.000Z';
  assert.deepEqual(intakeAlert('2027-01', now), { daysToIntake: 21, alertLevel: 0 });
  assert.deepEqual(intakeAlert('2027-01', '2026-12-25T10:00:00.000Z'), { daysToIntake: 7, alertLevel: 2 });
  assert.deepEqual(intakeAlert('2027-01', '2026-12-30T10:00:00.000Z'), { daysToIntake: 2, alertLevel: 3 });
  assert.deepEqual(intakeAlert('2027-01', '2026-12-30T10:00:00.000Z', [5]), { daysToIntake: 2, alertLevel: 1 });
  assert.deepEqual(intakeAlert('2026-12', now), { daysToIntake: null, alertLevel: 0, intakeStarted: true });
  assert.deepEqual(intakeAlert(null, now), { daysToIntake: null, alertLevel: 0 });
  assert.deepEqual(intakeAlert('2027-13', now), { daysToIntake: null, alertLevel: 0 });
});

test('ranking: a case inside the alert window ranks above one with the same score but no alert; chip is shown', () => {
  const base = { affected: 0, reVerify: 0, intakeMonth: '2027-07', missingFacts: 0 };
  const a = { requestKey: 'ADV-1', score: { ...base, intakeMonth: '2027-02', alertLevel: 0 } };
  const b = { requestKey: 'ADV-2', score: { ...base, intakeMonth: '2027-01', alertLevel: 2 } };
  assert.deepEqual([a, b].sort(compareCases).map((x) => x.requestKey), ['ADV-2', 'ADV-1']);
  // no alert levels at all (old data): unchanged order by intake month
  const o1 = { requestKey: 'ADV-1', score: { ...base, intakeMonth: '2027-02' } };
  const o2 = { requestKey: 'ADV-2', score: { ...base, intakeMonth: '2027-01' } };
  assert.deepEqual([o1, o2].sort(compareCases).map((x) => x.requestKey), ['ADV-2', 'ADV-1']);
});

test('Desk: configured alert days drive the chip; default days apply with no config', async () => {
  const mk = async (cfg) => {
    const kvs = memKvs();
    if (cfg) await saveConfig(kvs, validateConfig(cfg).config);
    const cases = samples.cases.map((c) => ({ requestKey: c.requestKey, facts: { ...c.facts, intakeMonth: '2027-01' } }));
    const jira = {
      getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
      searchCases: async () => searchResponse(cases), projectExists: async () => true, isSiteAdmin: async () => true,
    };
    const now = clock('2026-12-25T10:00:00.000Z'); // 7 days before 2027-01-01
    return makeDeskHandlers({ pack, kvs, now, log: () => {}, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira, confluence: {} });
  };
  const chip = (d) => d.cases.flatMap((c) => c.chips).find((x) => x.kind === 'deadline');
  const dflt = await (await mk(null)).getDesk({ context: { extension: { project: { key: 'ADV' } } } });
  assert.deepEqual(dflt.alertDays, [14, 7, 3]);
  assert.match(chip(dflt).text, /^Intake starts in 7 days$/);
  const custom = await (await mk({ ...v1, caseProjectKey: 'ADV', alertDays: '5' })).getDesk({ context: { extension: { project: { key: 'ADV' } } } });
  assert.deepEqual(custom.alertDays, [5]);
  assert.equal(chip(custom), undefined);
});

test('saveSetup stores the v2 fields (admin only) and rejects bad values without saving', async () => {
  const kvs = memKvs();
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse([]), projectExists: async () => true, isSiteAdmin: async () => true,
    listProjects: async () => [{ key: 'STU', name: 'S', type: 'service_desk' }, { key: 'FUP', name: 'F', type: 'software' }],
  };
  const h = makeDeskHandlers({ pack, kvs, now: clock(), log: () => {}, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira, confluence: {} });
  const ctx = { extension: { project: { key: 'STU' } } };
  const bad = await h.saveSetup({ context: ctx, payload: { ...v1, alertDays: '99' } });
  assert.match(bad.error, /1 to 60/);
  assert.equal(await kvs.get(CONFIG_KEY), undefined);
  const ok = await h.saveSetup({ context: ctx, payload: { ...v1, signOff: 'Team Sunrise', greetingStyle: 'hello', alertDays: '3, 21' } });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.config.alertDays, [21, 3]);
  const stored = await kvs.get(CONFIG_KEY);
  assert.equal(stored.signOff, 'Team Sunrise');
  assert.equal(stored.greetingStyle, 'hello');
  // non-admin read-only view includes the values but never the project list
  const h2 = makeDeskHandlers({ pack, kvs, now: clock(), log: () => {}, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira: { ...jira, isSiteAdmin: async () => false }, confluence: {} });
  const v = await h2.getSetup({ context: ctx });
  assert.equal(v.isAdmin, false);
  assert.equal(v.config.signOff, 'Team Sunrise');
  assert.equal(v.projects, undefined);
  assert.equal((await h2.saveSetup({ context: ctx, payload: v1 })).code, 'not_admin');
});

test('Rovo draft action uses the configured voice', async () => {
  const kvs = memKvs();
  await saveConfig(kvs, validateConfig({ ...v1, caseProjectKey: 'ADV', signOff: 'Team Sunrise', greetingStyle: 'dear' }).config);
  const caseRec = { requestKey: 'ADV-2', facts: samples.cases.find((c) => c.requestKey === 'ADV-2').facts };
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
    getIssue: async () => ({ ok: true, status: 'Open', projectKey: 'ADV', summary: 'SAMPLE DATA x' }),
    searchCases: async () => searchResponse([caseRec]), projectExists: async () => true,
  };
  const a = makeActions({ pack, kvs, jira, now: () => new Date('2026-12-10T00:00:00Z'), log: () => {}, logError: () => {} });
  const out = await a.draftStudentUpdate({ requestKey: 'ADV-2', variant: 'english' }, {});
  assert.match(out.whatTheStudentWouldSee, /^SAMPLE DATA\.\nFrom Acme Study Abroad\.\nDear student,/);
  assert.match(out.whatTheStudentWouldSee, /\nTeam Sunrise\n/);
});

test('sign-off and name: full-width digits are normalised then screened; other-script digits and mixed scripts are refused', () => {
  assert.equal(validateSignOff('Call ０４１２３４５６７８').ok, false); // full-width digits -> 0412345678 -> personal data
  assert.equal(validateSignOff('Call ٠٤١٢٣٤٥٦٧٨').ok, false); // Arabic-Indic digits
  assert.match(validateSignOff('Team ٣').error, /digits 0-9/);
  assert.match(validateSignOff('Team Sunrіse').error, /mix Latin/); // Cyrillic i
  assert.equal(validateSignOff('Team Sunrise 2027').ok, true);
  assert.equal(validateSignOff('తెలుగు బృందం').ok, true); // a single non-Latin script is fine
  assert.equal(validateConfig({ ...v1, consultancyName: 'Acme Stuԁy' }).ok, false);
  assert.equal(validateConfig({ ...v1, consultancyName: 'Ａcme Study' }).config.consultancyName, 'Acme Study'); // NFKC
});

test('a v1 config with a mixed-script name still loads (lenient load); a NEW save of it is refused', async () => {
  const kvs = memKvs();
  await kvs.set(CONFIG_KEY, { ...v1, consultancyName: 'Sunrise 教育' });
  const c = await loadConfig(kvs);
  assert.equal(c.saved, true);
  assert.equal(c.consultancyName, 'Sunrise 教育');
  assert.equal(c.caseProjectKey, 'STU');
  assert.equal(validateConfig({ ...v1, consultancyName: 'Sunrise 教育' }).ok, false);
});

test('ranking: a started intake month stays ahead of alerted cases (old order kept); alerts only reorder future intakes', () => {
  const s = (o) => ({ affected: 0, reVerify: 0, missingFacts: 0, ...o });
  const past = { requestKey: 'ADV-1', score: s({ intakeMonth: '2026-11', alertLevel: 0, intakeStarted: true }) };
  const soon = { requestKey: 'ADV-2', score: s({ intakeMonth: '2027-01', alertLevel: 3 }) };
  const later = { requestKey: 'ADV-3', score: s({ intakeMonth: '2027-02', alertLevel: 0 }) };
  assert.deepEqual([later, soon, past].sort(compareCases).map((x) => x.requestKey), ['ADV-1', 'ADV-2', 'ADV-3']);
  assert.deepEqual(intakeAlert('2026-11', '2026-12-11T00:00:00Z'), { daysToIntake: null, alertLevel: 0, intakeStarted: true });
});
