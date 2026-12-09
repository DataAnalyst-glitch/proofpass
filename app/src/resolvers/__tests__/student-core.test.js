// Phase 2 Part 2: deterministic student drafts, explicit Approve & publish (signed proofpass.studentUpdates),
// the student portal view, Rovo P18/P19/P20 and the D-031 demo-metrics reset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDeskHandlers } from '../desk-core.js';
import { runLiveCheck } from '../live-check.js';
import { makeActions } from '../../actions/action-core.js';
import { getCaseView } from '../../domain/case-view.js';
import { buildStudentDraft, translatePrompt } from '../../domain/student-update.js';
import { NOT_AGENT, AGENT_PERMISSION } from '../../domain/guard.js';
import { RESET_CONFIRM } from '../student-core.js';
import { AGGREGATE_KEY, LEGACY_AGGREGATE_KEY, SIGNING_KEY } from '../review-core.js';
import { STUDENT_UPDATES_PROPERTY, STUDENT_DISCLAIMER, validatePack, objectSignature } from '../../engine/index.js';
import { pack, samples, memKvs, clock, okFetch, s1BlockedS2Ok, searchResponse, HOURS } from './helpers.js';

const R1 = 'AU500-R1-ONSHORE-LODGEMENT';
const ctx = { extension: { project: { key: 'ADV' } } };
const OUTCOME = /\b(ineligible|eligible for|will be (granted|refused)|refus\w*|approved for|your chances|probability|guarantee)\b/i;
const TELUGU = 'నమస్కారం. ఇది మీ అభ్యర్థన ADV-2 గురించిన సమాచారం.';

const setup = async ({ agent = true, admin = false, s1Blocked = false } = {}) => {
  const kvs = memKvs();
  const now = clock();
  await runLiveCheck({ pack, fetchPage: s1Blocked ? s1BlockedS2Ok() : okFetch(), allowedHost: 'immi.homeaffairs.gov.au', kvs, now });
  now.advance(26 * HOURS);
  const props = new Map(samples.cases.map((c) => [`${c.requestKey}|proofpass.case`, structuredClone(c.facts)]));
  const get = (k, p) => (props.has(`${k}|${p}`) ? { ok: true, status: 200, value: structuredClone(props.get(`${k}|${p}`)) } : { ok: false, status: 404, value: null });
  const put = (k, p, v) => { props.set(`${k}|${p}`, structuredClone(v)); return { ok: true, status: 200 }; };
  const issues = new Map();
  let seq = 0;
  const perms = async () => ({ permissions: { [AGENT_PERMISSION]: { havePermission: agent }, BROWSE_PROJECTS: { havePermission: true } } });
  const search = async () => searchResponse(samples.cases.map((c) => ({
    requestKey: c.requestKey, facts: props.get(`${c.requestKey}|proofpass.case`), receipts: props.get(`${c.requestKey}|proofpass.receipts`), studentUpdates: props.get(`${c.requestKey}|${STUDENT_UPDATES_PROPERTY}`),
  })));
  const jira = {
    getMyPermissions: perms,
    isSiteAdmin: async () => admin,
    searchCases: search,
    getProperty: async (k) => get(k, 'proofpass.case'),
    putProperty: async (k, v) => put(k, 'proofpass.case', v),
    getIssueProperty: async (k, p) => get(k, p),
    putIssueProperty: async (k, p, v) => put(k, p, v),
    issueExists: async (k, idem) => issues.has(k) && issues.get(k).properties[0].value.idempotencyKey === idem,
    findTasksByLabel: async () => [],
    createIssue: async ({ fields, properties }) => { seq += 1; issues.set(`PPW-${seq}`, { fields, properties }); return { ok: true, status: 201, key: `PPW-${seq}` }; },
    linkIssues: async () => ({ ok: true, status: 201 }),
    addComment: async () => ({ ok: true, status: 201, id: '1' }),
  };
  const logs = [];
  const h = makeDeskHandlers({ pack, kvs, now, log: (l) => logs.push(l), fetchPage: s1Blocked ? s1BlockedS2Ok() : okFetch(), allowedHost: 'immi.homeaffairs.gov.au', jira, confluence: {} });
  const call = (name, payload) => h[name]({ context: ctx, payload });
  const actions = makeActions({ pack, kvs, jira: { getMyPermissions: perms, searchCases: search, getIssue: async () => ({ ok: true, status: 'Open', projectKey: 'ADV', summary: 'SAMPLE DATA' }) }, now: () => new Date(now()), log: () => {}, logError: () => {} });
  const portal = async (key = 'ADV-2', viewer = 'qm:sample:adv2-reporter') => getCaseView(
    { viewerAccountId: viewer, requestKey: key },
    { getReporterAccountId: async () => 'qm:sample:adv2-reporter', getParticipantAccountIds: async () => [], getStudentUpdates: async (k) => get(k, STUDENT_UPDATES_PROPERTY).value },
    { key: await kvs.getSecret(SIGNING_KEY), allowedHosts: pack.allowedHosts },
  );
  const confirmR1 = async (key = 'ADV-2') => {
    const desk = await call('getDesk');
    return call('decideImpact', { requestKey: key, changeId: desk.changes.find((c) => c.ruleId === R1).changeId, decision: 'confirmed' });
  };
  return { kvs, now, props, call, actions, portal, confirmR1, logs, issues };
};

test('pack studentUpdate templates are validated (disclaimer exact, every rule has topics)', () => {
  assert.deepEqual(validatePack(pack), []);
  const broken = structuredClone(pack);
  broken.studentUpdate.disclaimer = 'Something else';
  delete broken.studentUpdate.topics[R1];
  const errors = validatePack(broken);
  assert.ok(errors.some((e) => e.startsWith('studentUpdate.disclaimer')));
  assert.ok(errors.some((e) => e.startsWith(`studentUpdate.topics.${R1}`)));
});

test('draft is deterministic, plain, cited, labelled; uses only CURRENT CONFIRMED receipts; no outcome wording', async () => {
  const s = await setup();
  const before = await s.call('draftStudentUpdate', { requestKey: 'ADV-2' });
  assert.match(before.english.text, /Your counsellor is still reviewing/);
  assert.deepEqual(before.english.receiptIds, []);
  await s.confirmR1();
  const d = await s.call('draftStudentUpdate', { requestKey: 'ADV-2' });
  assert.equal(d.english.label, 'Draft — needs counsellor approval');
  assert.equal(d.english.published, false);
  assert.equal(d.english.receiptIds.length, 1);
  assert.match(d.english.text, /^SAMPLE DATA\.\nThis is an update about your request ADV-2\./);
  assert.match(d.english.text, /- where a Student visa application can be lodged from \(inside or outside Australia\)/);
  assert.match(d.simple.text, /- where you can apply from/);
  for (const t of [d.english.text, d.simple.text]) {
    assert.ok(t.endsWith(STUDENT_DISCLAIMER));
    assert.doesNotMatch(t, OUTCOME);
    assert.match(t, /https:\/\/immi\.homeaffairs\.gov\.au\//);
  }
  assert.equal(d.english.citations[0].url, 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500');
  // same inputs -> same text
  assert.equal((await s.call('draftStudentUpdate', { requestKey: 'ADV-2' })).english.text, d.english.text);
  assert.ok(d.translatePrompt.startsWith('Translate the following counsellor-approved update into Telugu'));
  assert.ok(d.translatePrompt.endsWith(d.english.text));
  assert.equal(translatePrompt('x').includes('do not add advice'), true);
  // drafting never writes
  assert.equal(s.props.has(`ADV-2|${STUDENT_UPDATES_PROPERTY}`), false);
});

test('Approve & publish: explicit confirm required, agent-only; stores ONE signed update; idempotent; portal shows it', async () => {
  const s = await setup();
  await s.confirmR1();
  assert.equal((await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'simple' })).code, 'confirm_required');
  assert.equal(s.props.has(`ADV-2|${STUDENT_UPDATES_PROPERTY}`), false, 'nothing published without the explicit confirm');
  assert.deepEqual(await (await setup({ agent: false })).call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'simple', confirm: true }), NOT_AGENT);
  const injected = await s.call('publishStudentUpdate', { requestKey: 'ADV-3', variant: 'simple', confirm: true, text: 'Your visa will be granted.' });
  assert.equal(injected.published, true);
  assert.doesNotMatch(injected.updates[0].text, /granted/, 'client-supplied text is ignored; the server rebuilds the draft');

  const portalBefore = await s.portal();
  assert.deepEqual(portalBefore.updates, []);
  const out = await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'simple', confirm: true });
  assert.equal(out.published, true);
  assert.equal(out.updates.length, 1);
  const [u] = out.updates;
  assert.equal(u.language, 'en-simple');
  assert.equal(u.approvedByCounsellor, true);
  assert.equal(u.label, 'SAMPLE DATA');
  assert.ok(u.sig);
  const draft = await s.call('draftStudentUpdate', { requestKey: 'ADV-2' });
  assert.equal(u.text, draft.simple.text, 'the student sees exactly the reviewed draft');

  const again = await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'simple', confirm: true });
  assert.equal(again.alreadyPublished, true);
  assert.equal(s.props.get(`ADV-2|${STUDENT_UPDATES_PROPERTY}`).updates.length, 1, 'double publish stores nothing new');

  const view = await s.portal();
  assert.equal(view.visible, true);
  assert.equal(view.updates.length, 1);
  assert.equal(view.updates[0].text, u.text);
  assert.equal(view.updates[0].languageName, 'Simple English');
  assert.equal(view.disclaimer, STUDENT_DISCLAIMER);
  assert.deepEqual(await s.portal('ADV-2', 'qm:sample:someone-else'), { visible: false });
  assert.ok(s.logs.some((l) => l === 'publishStudentUpdate published=1 languages=en-simple'));
  assert.ok(!s.logs.some((l) => l.includes(u.text.slice(0, 20))), 'no student text in logs');
});

test('Telugu: published only when the counsellor marks the AI-assisted translation as reviewed; labelled; linked to the English update', async () => {
  const s = await setup();
  await s.confirmR1();
  const d = await s.call('draftStudentUpdate', { requestKey: 'ADV-2' });
  // A reviewed translation keeps the request key and every official link of the English text.
  const TE = `${TELUGU}\nADV-2\n${d.english.citations.map((c) => `- ${c.title}: ${c.url}`).join('\n')}`;
  const notReviewed = await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'english', confirm: true, translation: { text: TE } });
  assert.equal(notReviewed.code, 'translation_not_reviewed');
  const pub = (text, variant = 'english') => s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant, confirm: true, translation: { text, reviewed: true } });
  assert.match((await pub(`${TE} student@example.com`)).error, /personal data/);
  // Security review M1: the whole text is screened (long lines, dates of birth, data hidden in URLs).
  assert.match((await pub(`${TE}
${'అ'.repeat(300)} student@example.com`)).error, /personal data/);
  assert.match((await pub(`${TE}
Date of birth 1999-04-12`)).error, /personal data/);
  // Security review H1: no link other than the official citations, even inside a reviewed translation.
  assert.match((await pub(`${TE}
- Pay the fee: https://evil.example/pay`)).error, /not one of the official sources/);
  assert.match((await pub(`${TE}
https://immi.homeaffairs.gov.au/x?e=0412345678`)).error, /not one of the official sources/);
  assert.equal((await pub(TELUGU)).code, 'translation_incomplete');
  assert.match((await pub(TE, 'simple')).error, /only be published with the English update/);
  assert.equal(s.props.has(`ADV-2|${STUDENT_UPDATES_PROPERTY}`), false);
  const out = await pub(TE);
  assert.deepEqual(out.updates.map((u) => u.language), ['en', 'te']);
  assert.equal(out.updates[1].translationOf, out.updates[0].updateId);
  assert.equal(out.updates[1].aiAssisted, true);
  const view = await s.portal();
  assert.equal(view.updates[0].aiLabel, 'AI-assisted translation — reviewed by counsellor');
  assert.equal(view.updates[0].text, TE);
});

test('one damaged update never hides the others, and publishing refuses to overwrite unverifiable history (security review L2)', async () => {
  const s = await setup();
  await s.confirmR1();
  await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'english', confirm: true });
  await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'simple', confirm: true });
  const k = `ADV-2|${STUDENT_UPDATES_PROPERTY}`;
  const rec = s.props.get(k);
  s.props.set(k, { ...rec, updates: [{ ...rec.updates[0], citations: [{ title: 'x', url: 'not a url', lastConfirmedAt: null }] }, rec.updates[1]] });
  const view = await s.portal();
  assert.equal(view.updates.length, 1, 'the valid update is still shown');
  const before = JSON.stringify(s.props.get(k));
  const refused = await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'english', confirm: true, translation: null });
  assert.equal(refused.code, 'updates_invalid');
  assert.equal(JSON.stringify(s.props.get(k)), before, 'nothing overwritten');
});

test('portal shows only official citation URLs as links (security review H1)', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../../frontend/portal.jsx', import.meta.url), 'utf8');
  assert.match(src, /citations\.some\(\(c\) => c\.url === m\[2\]\)/);
});

test('portal never shows an update edited or added outside ProofPass (signature)', async () => {
  const s = await setup();
  await s.confirmR1();
  await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'english', confirm: true });
  const rec = s.props.get(`ADV-2|${STUDENT_UPDATES_PROPERTY}`);
  const forged = { ...rec.updates[0], updateId: 'upd-0000000000000001', text: 'Your visa will be granted.' };
  forged.sig = objectSignature(forged, 'f'.repeat(64));
  s.props.set(`ADV-2|${STUDENT_UPDATES_PROPERTY}`, { ...rec, updates: [{ ...rec.updates[0], text: `${rec.updates[0].text} edited` }, forged] });
  const view = await s.portal();
  assert.deepEqual(view.updates, []);
  assert.match(view.emptyText, /^No updates from your counsellor yet/);
});

test('Golden P18 before/after publishing, P19 simple-English draft (nothing published), P20 approval from studentUpdates only', async () => {
  const s = await setup();
  await s.confirmR1();
  // P19
  const p19 = await s.actions.draftStudentUpdate({ requestKey: 'ADV-2', variant: 'simple' });
  assert.equal(p19.label, 'Draft — needs counsellor approval');
  assert.equal(p19.published, false);
  assert.match(p19.publishing, /^Nothing has been published\./);
  assert.match(p19.whatTheStudentWouldSee, /^SAMPLE DATA\.\nHello\. This is about your request ADV-2\./);
  assert.equal(s.props.has(`ADV-2|${STUDENT_UPDATES_PROPERTY}`), false);
  // P18 before
  const before = await s.actions.getCaseReceipts({ requestKey: 'ADV-2' });
  assert.equal(before.sentToStudent, false);
  assert.match(before.studentUpdates, /^Nothing has been sent to the student\./);
  assert.deepEqual(before.publishedUpdates, []);
  // P20 before: no update to approve
  assert.equal(before.publishedUpdates.length, 0);
  await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'simple', confirm: true });
  // P18 after + P20
  const after = await s.actions.getCaseReceipts({ requestKey: 'ADV-2' });
  assert.equal(after.sentToStudent, true);
  assert.match(after.studentUpdates, /^1 update published to the student portal; the latest on 2026-12-09\. Each one was approved by a counsellor with "Approve & publish" in Today's Desk\./);
  assert.equal(after.publishedUpdates[0].approvedByCounsellor, true);
  assert.equal(after.publishedUpdates[0].approvedVia, "Approve & publish in Today's Desk");
  assert.equal(after.publishedUpdates[0].language, 'Simple English');
  assert.equal(after.publishedUpdates[0].basedOnDecisions, 1);
  assert.ok(!JSON.stringify(after).includes('qm:'), 'no account ids');
  // other cases still have nothing
  assert.equal((await s.actions.getCaseReceipts({ requestKey: 'ADV-5' })).sentToStudent, false);
});

test('D-031 reset demo metrics: typed confirm + site admin; removes SAMPLE aggregates only, never live', async () => {
  const s = await setup({ admin: false });
  await s.confirmR1();
  await s.kvs.set(LEGACY_AGGREGATE_KEY('AU-500'), { schema: 1, counts: { confirmed: 3 }, durationsMs: [1, 2, 3] });
  await s.kvs.set(AGGREGATE_KEY('AU-500', 'live'), { schema: 1, counts: { confirmed: 1 }, durationsMs: [9] });
  assert.ok(await s.kvs.get(AGGREGATE_KEY('AU-500', 'sample')));
  assert.equal((await s.call('resetDemoMetrics', {})).code, 'confirm_required');
  assert.equal((await s.call('resetDemoMetrics', { confirm: RESET_CONFIRM })).code, 'not_admin');
  const desk1 = await s.call('getDesk');
  assert.equal(desk1.metrics.decisionsRecorded, 5);
  const a = await setup({ admin: true });
  for (const [k, v] of s.kvs.m) a.kvs.m.set(k, v);
  const out = await a.call('resetDemoMetrics', { confirm: RESET_CONFIRM });
  assert.deepEqual(out, { reset: true, removed: 2 });
  assert.equal(await a.kvs.get(AGGREGATE_KEY('AU-500', 'sample')), undefined);
  assert.equal(await a.kvs.get(LEGACY_AGGREGATE_KEY('AU-500')), undefined);
  assert.ok(await a.kvs.get(AGGREGATE_KEY('AU-500', 'live')), 'live metrics untouched');
  assert.equal((await a.call('getDesk')).metrics.decisionsRecorded, 1);
});

test('buildStudentDraft: superseded or rejected receipts are not mentioned; checklist statuses in plain words', () => {
  const c = {
    requestKey: 'ADV-7', sampleData: false,
    receipts: [
      { receiptId: 'rcpt-0000000000000001', ruleId: R1, decision: 'confirmed', status: 'superseded', evidence: [] },
      { receiptId: 'rcpt-0000000000000002', ruleId: 'AU500-R4-INCLUDE-FAMILY', decision: 'rejected', status: 'current', evidence: [] },
    ],
    checklist: [{ title: 'Confirmation of Enrolment (CoE)', displayStatus: 're_verify' }, { title: 'Health examinations (if required)', displayStatus: 'not_started' }],
  };
  const d = buildStudentDraft({ pack, c, sources: [], variant: 'english' });
  assert.deepEqual(d.receiptIds, []);
  assert.match(d.text, /^This is an update about your request ADV-7\./);
  assert.match(d.text, /Your counsellor is still reviewing/);
  assert.match(d.text, /- Confirmation of Enrolment \(CoE\): your counsellor will check this again because official information changed/);
  assert.doesNotMatch(d.text, /Health examinations/);
  assert.equal(d.citations.length, pack.sources.length);
});

test('R1 fallback end to end (D-042): S1 blocked, fresh storage -> confirm, receipt and student draft say build-time capture, never live', async () => {
  const s = await setup({ s1Blocked: true });
  const out = await s.confirmR1();
  assert.equal(out.saved, true, JSON.stringify(out));
  const receipt = s.props.get('ADV-2|proofpass.receipts').receipts[0];
  assert.equal(receipt.evidence[0].label, 'OFFICIAL SOURCE');
  assert.equal(receipt.evidence[0].lastConfirmedAt, null);
  const { receiptLines } = await import('../../domain/receipts.js');
  const lines = receiptLines(receipt).join('\n');
  assert.match(lines, /build-time capture of the official page; the live check was blocked by the site/);
  assert.doesNotMatch(lines, /last confirmed \d{4}/);
  const d = await s.call('draftStudentUpdate', { requestKey: 'ADV-2' });
  assert.match(d.english.text, /student-500 \(verified from the official page at build time on 2026-12-08\)/);
  assert.doesNotMatch(d.english.text + d.simple.text, /last confirmed|live check/i);
  const pub = await s.call('publishStudentUpdate', { requestKey: 'ADV-2', variant: 'english', confirm: true });
  assert.equal(pub.published, true, JSON.stringify(pub));
});
