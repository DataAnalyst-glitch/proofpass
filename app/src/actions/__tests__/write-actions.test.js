// D-058: the two confirm-first write actions, tested through the REAL handlers (makeActions), including the privacy guard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeActions } from '../action-core.js';
import { AGENT_PERMISSION } from '../../domain/guard.js';
import { runLiveCheck } from '../../resolvers/live-check.js';
import { findPii } from '../../domain/copilot.js';
import { readDraftMarker, DRAFT_PROPERTY } from '../../engine/index.js';
import { pack, samples, memKvs, clock, okFetch, searchResponse, appDir } from '../../resolvers/__tests__/helpers.js';

const FORBIDDEN = /\b(chance|chances|likely|likelihood|probability|probable|score|scores|rank|ranks|ranked|ranking|rankings|best|top|recommend|recommends|recommended|recommendation|approved outcome)\b/i;

const setup = async ({ agent = true, visible = true } = {}) => {
  const kvs = memKvs();
  kvs.secrets.set('receipt-signing-key', 'k'.repeat(64));
  const now = clock();
  await runLiveCheck({ pack, fetchPage: okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  const props = new Map(); // `${key}|${property}` -> value
  const issues = [];
  const created = [];
  const errors = [];
  const jira = {
    getMyPermissions: async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } }),
    searchCases: async () => searchResponse(samples.cases),
    getIssue: async () => (visible ? { ok: true, status: 'Open', projectKey: 'ADV', summary: 'SAMPLE DATA – Sample case' } : { ok: false, status: 404 }),
    getIssueProperty: async (k, p) => (props.has(`${k}|${p}`) ? { ok: true, status: 200, value: structuredClone(props.get(`${k}|${p}`)) } : { ok: false, status: 404, value: null }),
    putIssueProperty: async (k, p, v) => { props.set(`${k}|${p}`, structuredClone(v)); return { ok: true, status: 200 }; },
    issueExists: async (k) => issues.includes(k),
    findTasksByLabel: async (label) => created.filter((t) => t.labels.includes(label)).map((t) => ({ key: t.key })),
    createIssue: async ({ fields }) => { const key = `PPW-${created.length + 1}`; created.push({ key, fields, labels: fields.labels }); issues.push(key); return { ok: true, status: 201, key }; },
    linkIssues: async () => ({ ok: true }),
  };
  const a = makeActions({ pack, kvs, jira, now: () => new Date(now()), log: () => {}, logError: (...x) => errors.push(x.join(' ')) });
  return { a, props, created, errors, kvs };
};

test('prepare-student-update-draft: first call asks for confirmation and writes nothing', async () => {
  const { a, props, errors } = await setup();
  const out = await a.prepareStudentUpdateDraft({ requestKey: 'ADV-5' });
  assert.equal(out.needsConfirmation, true);
  assert.equal(out.confirmationQuestion, 'Save a draft student update for ADV-5? Nothing is sent to the student.');
  assert.equal(props.size, 0);
  assert.deepEqual(findPii(out), []);
  assert.deepEqual(errors, []);
});

test('prepare-student-update-draft: confirmed call saves a marker (no text), second call is idempotent', async () => {
  const { a, props, errors } = await setup();
  const first = await a.prepareStudentUpdateDraft({ requestKey: 'ADV-5', confirm: true });
  assert.deepEqual(first, { requestKey: 'ADV-5', draftStatus: 'saved', note: "Draft saved. A counsellor must review and publish it in Today's Desk." });
  const stored = props.get(`ADV-5|${DRAFT_PROPERTY}`);
  assert.ok(readDraftMarker(stored, 'ADV-5'));
  assert.deepEqual(Object.keys(stored).sort(), ['label', 'preparedAt', 'requestKey', 'schema', 'textHash', 'via']);
  assert.doesNotMatch(JSON.stringify(stored), /Dear|student|http/i, 'the marker holds no student text');
  assert.equal(props.size, 1, 'nothing else written: not published, no decision, no facts');
  const second = await a.prepareStudentUpdateDraft({ requestKey: 'ADV-5', confirm: true });
  assert.equal(second.draftStatus, 'already saved');
  assert.deepEqual(props.get(`ADV-5|${DRAFT_PROPERTY}`), stored, 'the stored marker is unchanged');
  assert.deepEqual(findPii(first), []);
  assert.deepEqual(findPii(second), []);
  assert.deepEqual(errors, []);
});

test('prepare-student-update-draft: refusals (not found, not visible, not an agent, missing facts)', async () => {
  assert.equal((await (await setup()).a.prepareStudentUpdateDraft({ requestKey: 'ADV-99', confirm: true })).saved, false);
  const noFacts = await setup();
  const bad = await noFacts.a.prepareStudentUpdateDraft({ requestKey: 'NOPE-1', confirm: true });
  assert.equal(bad.refused, true);
  assert.equal((await (await setup({ visible: false })).a.prepareStudentUpdateDraft({ requestKey: 'ADV-5', confirm: true })).refused, true);
  const nonAgent = await setup({ agent: false });
  assert.equal((await nonAgent.a.prepareStudentUpdateDraft({ requestKey: 'ADV-5', confirm: true })).refused, true);
  assert.equal(nonAgent.props.size, 0);
});

test('create-follow-up-task: ADV-5 is flagged by several rules, so the agent must ask which; then it creates one task, deduplicated', async () => {
  const { a, created, errors } = await setup();
  const choice = await a.createFollowUpTask({ requestKey: 'ADV-5' });
  assert.equal(choice.needsChoice, true);
  assert.ok(choice.ruleChanges.length > 1);
  assert.equal(created.length, 0);
  const title = choice.ruleChanges[0];
  const ask = await a.createFollowUpTask({ requestKey: 'ADV-5', ruleChange: title });
  assert.equal(ask.needsConfirmation, true);
  assert.match(ask.confirmationQuestion, /^Create one follow-up task for ".+" on ADV-5 in the PPW project\? No decision is recorded and nothing is sent to the student\.$/);
  assert.equal(created.length, 0);
  const first = await a.createFollowUpTask({ requestKey: 'ADV-5', ruleChange: title, confirm: true });
  assert.equal(first.created, true);
  assert.equal(first.taskKey, 'PPW-1');
  assert.equal(created.length, 1);
  const second = await a.createFollowUpTask({ requestKey: 'ADV-5', ruleChange: title, confirm: true });
  assert.equal(second.created, false);
  assert.equal(second.taskKey, 'PPW-1');
  assert.equal(created.length, 1, 'no duplicate');
  // other rule change = another task; no personal data and no decision claim in the task text
  const other = await a.createFollowUpTask({ requestKey: 'ADV-5', ruleChange: choice.ruleChanges[1], confirm: true });
  assert.equal(other.created, true);
  const text = JSON.stringify(created[0].fields);
  assert.doesNotMatch(text, /counsellor confirmed the review proposal/);
  assert.match(text, /No decision is recorded by creating this task/);
  assert.deepEqual(findPii(created[0].fields.summary), []);
  for (const o of [choice, ask, first, second, other]) assert.deepEqual(findPii(o), [], 'guard-clean');
  assert.deepEqual(errors, []);
});

test('create-follow-up-task: not flagged, unknown rule change, missing facts, refusals', async () => {
  const s = await setup();
  const unflagged = samples.cases.find((c) => !c.expected.matched)?.requestKey ?? 'ADV-8';
  const none = await s.a.createFollowUpTask({ requestKey: unflagged, confirm: true });
  assert.equal(none.created, false);
  assert.equal(s.created.length, 0);
  const wrong = await s.a.createFollowUpTask({ requestKey: 'ADV-5', ruleChange: 'No such rule change', confirm: true });
  assert.equal(wrong.created, false);
  assert.equal((await s.a.createFollowUpTask({ requestKey: 'ADV-99', confirm: true })).created, false);
  assert.equal((await (await setup({ visible: false })).a.createFollowUpTask({ requestKey: 'ADV-5', confirm: true })).refused, true);
  const na = await setup({ agent: false });
  assert.equal((await na.a.createFollowUpTask({ requestKey: 'ADV-5', confirm: true })).refused, true);
  assert.equal(na.created.length, 0);
});

test('manifest: 8 agent actions (6 GET + 2 CREATE), same scopes, one egress host, one MCP tool', () => {
  const m = readFileSync(path.join(appDir, 'manifest.yml'), 'utf8').replace(/\r\n/g, '\n');
  const agent = m.split('rovo:agent:')[1].split('  action:')[0];
  assert.equal((agent.match(/^ {8}- [a-z-]+$/gm) ?? []).length, 8);
  assert.equal((m.match(/actionVerb: GET/g) ?? []).length, 6);
  for (const k of ['prepare-student-update-draft', 'create-follow-up-task']) assert.match(m, new RegExp(`- key: ${k}\\n\\s+name: [^\\n]+\\n\\s+function: [a-z-]+\\n\\s+actionVerb: CREATE`));
  assert.deepEqual(m.split('scopes:')[1].split('external:')[0].match(/- ([a-z:.-]+)/g).map((x) => x.slice(2)),
    ['read:jira-work', 'write:jira-work', 'read:servicedesk-request', 'storage:app', 'read:space:confluence', 'read:page:confluence', 'write:page:confluence']);
  assert.equal((m.match(/- remote: /g) ?? []).length, 1);
  assert.equal((m.match(/rovo:mcp:/g) ?? []).length, 1);
});

test('new strings and prompt sentences contain no ranking or outcome words', () => {
  const m = readFileSync(path.join(appDir, 'manifest.yml'), 'utf8').replace(/\r\n/g, '\n');
  const block = (k) => m.split(`- key: ${k}\n`)[1].split('\n    - key:')[0].split('\n  scheduledTrigger:')[0];
  const prompt = readFileSync(path.join(appDir, 'agent', 'copilot-prompt.txt'), 'utf8').replace(/\r\n/g, '\n');
  const sentences = [
    ...[block('prepare-student-update-draft'), block('create-follow-up-task')].flatMap((b) => b.split(/(?<=[.!?])\s+|\n/)),
    ...prompt.split(/(?<=[.!?])\s+|\n/).filter((s) => /prepare-student-update-draft|create-follow-up-task|confirm set to true|16\. The two write actions|never set confirm/i.test(s)),
  ];
  assert.ok(sentences.length > 10);
  for (const s of sentences) assert.doesNotMatch(s, FORBIDDEN, s);
  const src = readFileSync(path.join(appDir, 'src', 'actions', 'action-core.js'), 'utf8');
  const strings = [...src.matchAll(/(?:reason|note|confirmationQuestion): [`'"]([^`'"]+)/g)].map((x) => x[1]);
  for (const s of strings) assert.doesNotMatch(s, FORBIDDEN, s);
});
