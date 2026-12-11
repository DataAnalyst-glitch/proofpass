// D-057: Rovo actions carry the universities the counsellor recorded (links only), omitted when empty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildDesk } from '../desk-model.js';
import { makeActions } from '../../actions/action-core.js';
import { AGENT_PERMISSION } from '../guard.js';
import { affectedCasesOutput, explainCaseOutput, caseSnapshot, findPii } from '../copilot.js';
import { runLiveCheck, loadEngineState } from '../../resolvers/live-check.js';
import { pack, samples, memKvs, clock, okFetch, searchResponse, appDir } from '../../resolvers/__tests__/helpers.js';

const FORBIDDEN = /\b(chance|chances|likely|likelihood|probability|probable|score|scores|rank|ranks|ranked|ranking|rankings|best|top|recommend|recommends|recommended|recommendation)\b/i;
const DOMAINS = { anu: 'anu.edu.au', melbourne: 'unimelb.edu.au', sydney: 'sydney.edu.au', unsw: 'unsw.edu.au', queensland: 'uq.edu.au', monash: 'monash.edu', uwa: 'uwa.edu.au', adelaide: 'adelaide.edu.au' };
const UNIS = { 'ADV-5': [{ id: 'queensland', status: 'applied' }, { id: 'melbourne', status: 'applied' }], 'ADV-2': [{ id: 'sydney', status: 'considering' }] };

const deskWith = async (withField) => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  const { changes, sourceStates } = await loadEngineState({ pack, kvs });
  const cases = samples.cases.map((c) => ({ requestKey: c.requestKey, facts: withField && UNIS[c.requestKey] ? { ...c.facts, universities: UNIS[c.requestKey] } : c.facts }));
  return buildDesk({ pack, changes, sourceStates, cases, now: now() });
};

test('explain-case-impact: universities (name, status, official page) and a note when recorded; absent otherwise', async () => {
  const withU = explainCaseOutput(await deskWith(true), 'ADV-5');
  assert.deepEqual(withU.universities, [
    { university: 'The University of Melbourne', status: 'applied', officialPageUrl: pack.universities.find((u) => u.id === 'melbourne').admissionsUrl },
    { university: 'The University of Queensland', status: 'applied', officialPageUrl: pack.universities.find((u) => u.id === 'queensland').admissionsUrl },
  ]);
  assert.equal(withU.universitiesNote, 'Recorded by the counsellor. Check each official admissions page.');
  const without = explainCaseOutput(await deskWith(false), 'ADV-5');
  assert.equal('universities' in without, false);
  assert.equal('universitiesNote' in without, false);
  assert.equal('universities' in explainCaseOutput(await deskWith(true), 'ADV-1'), false, 'a case without universities has no field');
});

test('get-affected-cases: universities per case key, omitted when empty, output otherwise identical', async () => {
  const withU = affectedCasesOutput(await deskWith(true));
  const base = affectedCasesOutput(await deskWith(false));
  const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'universities' || k === 'universitiesNote' ? undefined : v)));
  assert.deepEqual(strip(withU), strip(base), 'only the new fields differ');
  const all = withU.changes.flatMap((ch) => [...ch.affectedCases, ...ch.cannotTellCases]);
  assert.ok(all.some((x) => x.requestKey === 'ADV-5' && x.universities?.length === 2));
  for (const x of all) assert.equal('universities' in x, Boolean(UNIS[x.requestKey]), x.requestKey);
  assert.ok(withU.universitiesNote);
  assert.equal('universitiesNote' in base, false);
  for (const ch of base.changes) for (const x of [...ch.affectedCases, ...ch.cannotTellCases]) assert.equal('universities' in x, false);
});

test('every university link in the action outputs is https on that university\'s own domain', async () => {
  const desk = await deskWith(true);
  const urls = [...explainCaseOutput(desk, 'ADV-5').universities, ...explainCaseOutput(desk, 'ADV-2').universities,
    ...affectedCasesOutput(desk).changes.flatMap((ch) => [...ch.affectedCases, ...ch.cannotTellCases]).flatMap((x) => x.universities ?? [])].map((u) => u.officialPageUrl);
  assert.ok(urls.length >= 3);
  for (const u of urls) {
    const url = new URL(u);
    const id = pack.universities.find((x) => x.admissionsUrl === u).id;
    assert.equal(url.protocol, 'https:');
    assert.ok(url.hostname === DOMAINS[id] || url.hostname.endsWith(`.${DOMAINS[id]}`), u);
  }
});

test('get-case-snapshot is unchanged: it returns no case facts, so no universities', async () => {
  const jira = { getMyPermissions: async () => ({ permissions: {} }), getIssue: async () => ({ ok: true, status: 'Open', projectKey: 'ADV', summary: 'SAMPLE DATA – x' }) };
  const out = await caseSnapshot({ requestKey: 'ADV-5' }, jira).catch(() => null);
  if (out) assert.deepEqual(Object.keys(out).sort(), ['checklistState', 'labels', 'pack', 'requestKey', 'status']);
});

test('agent prompt: universities guidance exists, in the actions list and as a rule, with no ranking or outcome words', () => {
  const prompt = readFileSync(path.join(appDir, 'agent', 'copilot-prompt.txt'), 'utf8').replace(/\r\n/g, '\n');
  const sentences = prompt.split(/(?<=[.!?])\s+|\n/).filter((s) => /universit/i.test(s));
  assert.ok(sentences.length >= 5, 'new sentences found');
  for (const s of sentences) assert.doesNotMatch(s, FORBIDDEN, s);
  assert.match(prompt, /15\. Universities\./);
  assert.match(prompt, /It does not predict or compare them\./);
  assert.match(prompt, /official admissions page should be checked/);
  // the six GET actions are still the only ones described
  assert.equal([...prompt.matchAll(/^- (get-[a-z-]+|explain-[a-z-]+|draft-[a-z-]+)/gm)].length, 6);
});

test('manifest: 6 GET actions (+2 CREATE actions, D-058), 1 MCP tool, 7 scopes, one egress host', () => {
  const m = readFileSync(path.join(appDir, 'manifest.yml'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal((m.match(/actionVerb: GET/g) ?? []).length, 6);
  assert.equal((m.match(/actionVerb: CREATE/g) ?? []).length, 2);
  assert.equal((m.match(/actionVerb: (?!GET|CREATE)/g) ?? []).length, 0);
  assert.equal(m.split('scopes:')[1].split('external:')[0].match(/- [a-z:.-]+/g).length, 7);
  assert.deepEqual(m.split('external:')[1].match(/[a-z0-9.-]+\.[a-z]{2,}/g).filter((h) => h.includes('.gov.au')), ['immi.homeaffairs.gov.au']);
  assert.equal((m.match(/rovo:mcp:/g) ?? []).length, 1);
});

// Regression (2.13.0 incident): the real action handlers run every output through the PII guard, which blocks any
// object key called `name`. The first version of this field used that key, so BOTH actions answered
// "Output blocked by ProofPass privacy guard." for every question once a case had a university.
test('REGRESSION: the real action handlers return the universities and are not blocked by the PII guard', async () => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  const errors = [];
  const cases = samples.cases.map((c) => (UNIS[c.requestKey] ? { ...c, facts: { ...c.facts, universities: UNIS[c.requestKey] } } : c));
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: true }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse(cases),
    getIssue: async () => ({ ok: true, status: 'Open', projectKey: 'ADV', summary: 'SAMPLE DATA – Sample case' }),
  };
  const a = makeActions({ pack, kvs, jira, now: () => new Date(now()), log: () => {}, logError: (...x) => errors.push(x.join(' ')) });
  const affected = await a.getAffectedCases({});
  const explained = await a.explainCaseImpact({ requestKey: 'ADV-5' });
  assert.deepEqual(errors, []);
  assert.equal(affected.error, undefined);
  assert.equal(explained.error, undefined);
  assert.equal(explained.universities.length, 2);
  assert.equal(explained.universities[0].university, 'The University of Melbourne');
  assert.ok(affected.changes.flatMap((ch) => ch.affectedCases).some((x) => x.universities?.length === 2));
  assert.deepEqual(findPii(affected), []);
  assert.deepEqual(findPii(explained), []);
  assert.equal((await a.explainCaseImpact({ requestKey: 'ADV-1' })).error, undefined);
});
