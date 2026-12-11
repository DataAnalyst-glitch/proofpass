// Student-visible updates (Phase 2 Part 2) and the demo-metrics reset (D-031). No Forge imports (injected deps).
// - Drafts are deterministic (pack templates + current confirmed receipts + checklist + official sources).
// - NOTHING reaches the student without an explicit counsellor "Approve & publish" (confirm flag + agent check).
//   The server rebuilds the English text itself; only a counsellor-reviewed translation is taken from the client.
// - Published updates are HMAC-signed into `proofpass.studentUpdates` (no new scope: write:jira-work).
import { sha256Hex, buildUpdate, readUpdatesRecord, appendUpdates, screenStudentText, textHash, STUDENT_UPDATES_PROPERTY, AI_TRANSLATION_LABEL } from '../engine/index.js';
import { buildStudentDraft, translatePrompt } from '../domain/student-update.js';
import { acquire, release, signingKey, AGGREGATE_KEY, LEGACY_AGGREGATE_KEY } from './review-core.js';

const KEY = /^([A-Z][A-Z0-9_]{1,9})-[1-9][0-9]{0,8}$/;
export const RESET_CONFIRM = 'RESET DEMO METRICS';
const refuse = (error, extra = {}) => ({ error, ...extra });

const findCase = (desk, requestKey) => desk.cases.find((c) => c.requestKey === requestKey) ?? null;
const checkKey = (requestKey, projectKey) => {
  const m = KEY.exec(String(requestKey ?? ''));
  if (!m) return 'Invalid request key';
  if (m[1] !== projectKey) return 'Request is not in this project';
  return null;
};

// deps: { pack, kvs, now, log, jira, desk(projectKey) }
export const draftStudentUpdate = async ({ pack, payload, projectKey, desk, consultancyName = '', voice = {} }) => {
  const bad = checkKey(payload.requestKey, projectKey);
  if (bad) return refuse(bad);
  const d = await desk(projectKey);
  const c = findCase(d, payload.requestKey);
  if (!c) return refuse('This request is not on Today\'s Desk.');
  const english = buildStudentDraft({ pack, c, sources: d.sources, variant: 'english', consultancyName, ...voice });
  const simple = buildStudentDraft({ pack, c, sources: d.sources, variant: 'simple', consultancyName, ...voice });
  return { english, simple, translatePrompt: translatePrompt(english.text), published: c.studentUpdates };
};

export const publishStudentUpdate = async ({ pack, payload, projectKey, kvs, now, log = () => {}, jira, desk, consultancyName = '', voice = {} }) => {
  const { requestKey } = payload;
  const bad = checkKey(requestKey, projectKey);
  if (bad) return refuse(bad);
  if (payload.confirm !== true) return refuse('Publishing needs an explicit confirmation.', { code: 'confirm_required' });
  const variant = payload.variant === 'simple' ? 'simple' : payload.variant === 'english' ? 'english' : null;
  if (!variant) return refuse('Choose the English or the Simple English update.');
  const tr = payload.translation ?? null;
  if (tr !== null) {
    if (variant !== 'english') return refuse('A translation can only be published with the English update.');
    if (typeof tr !== 'object' || tr.reviewed !== true) return refuse('Confirm that you reviewed the AI-assisted translation before publishing it.', { code: 'translation_not_reviewed' });
    if (typeof tr.text !== 'string' || !tr.text.trim()) return refuse('The translation is empty.');
  }

  const lk = `lock:publish:${sha256Hex(requestKey).slice(0, 16)}`;
  const held = await acquire(kvs, lk, now);
  if (!held) return refuse('Another update on this request is being published. Try again in a moment.', { code: 'in_progress' });
  try {
    const d = await desk(projectKey);
    const c = findCase(d, requestKey);
    if (!c) return refuse('This request is not on Today\'s Desk.');
    const draft = buildStudentDraft({ pack, c, sources: d.sources, variant, consultancyName, ...voice });
    if (screenStudentText(draft.text, { allowedUrls: draft.citations.map((x) => x.url) }).length) return refuse('The draft could not be checked for publishing. Nothing was published.');
    const key = await signingKey(kvs, { create: true });
    const got = await jira.getIssueProperty(requestKey, STUDENT_UPDATES_PROPERTY);
    if (!got.ok && got.status !== 404) return refuse(`Jira refused the read (HTTP ${got.status})`);
    const raw = got.ok ? got.value : null;
    const rec = readUpdatesRecord(raw, { requestKey, key, allowedHosts: pack.allowedHosts });
    // Never overwrite history that ProofPass cannot verify (security review L2): a Jira admin must look first.
    if (!rec.ok || rec.dropped > 0) return refuse('The published updates stored on this request were changed outside ProofPass. Nothing was published; ask a Jira admin to check the request.', { code: 'updates_invalid' });
    if (tr) {
      const allowedUrls = draft.citations.map((x) => x.url);
      const problems = screenStudentText(tr.text, { allowedUrls });
      if (problems.length) return refuse(`The translation cannot be published: ${problems[0].replace(/^text: /, '')}.`);
      // The reviewed translation must keep the request key and every official link of the English text (L3).
      if (!tr.text.includes(requestKey) || allowedUrls.some((u) => !tr.text.includes(u))) return refuse('The translation must keep the request key and every official link from the English text unchanged.', { code: 'translation_incomplete' });
    }
    const latest = (lang) => [...rec.value.updates].reverse().find((u) => u.language === lang) ?? null;

    const publishedAt = now();
    const sample = c.sampleData;
    const out = [];
    let main = latest(draft.language);
    const mainSame = main && textHash(main.text) === textHash(draft.text);
    if (!mainSame) {
      main = buildUpdate({ requestKey, publishedAt, language: draft.language, title: draft.title, text: draft.text, citations: draft.citations, receiptIds: draft.receiptIds, sample, key });
      out.push(main);
    }
    if (tr) {
      const prevTe = latest('te');
      if (!(prevTe && textHash(prevTe.text) === textHash(tr.text) && prevTe.translationOf === main.updateId)) {
        out.push(buildUpdate({ requestKey, publishedAt, language: 'te', title: AI_TRANSLATION_LABEL, text: tr.text, citations: draft.citations, receiptIds: draft.receiptIds, sample, translationOf: main.updateId, key }));
      }
    }
    if (!out.length) return { published: false, alreadyPublished: true, updates: [main, ...(tr ? [latest('te')] : [])] };

    const fitted = appendUpdates(rec.value, out);
    if (!fitted.ok) return refuse('This update is too long to store. Nothing was published.');
    const again = await jira.getIssueProperty(requestKey, STUDENT_UPDATES_PROPERTY);
    if (JSON.stringify(again.ok ? again.value : null) !== JSON.stringify(raw)) return refuse('Updates on this request changed while publishing. Nothing was published; reload and try again.', { code: 'conflict' });
    const put = await jira.putIssueProperty(requestKey, STUDENT_UPDATES_PROPERTY, fitted.value);
    if (!put.ok) return refuse(`Jira refused to save the update (HTTP ${put.status}). Nothing was published.`);
    log(`publishStudentUpdate published=${out.length} languages=${out.map((u) => u.language).join(',')}`);
    return { published: true, updates: out };
  } finally {
    await release(kvs, lk, held);
  }
};

// D-031: site-admin-only reset of the SAMPLE (demo) review aggregates. Real ("live") aggregates are never touched.
export const resetDemoMetrics = async ({ pack, payload, kvs, log = () => {}, jira }) => {
  if (payload.confirm !== RESET_CONFIRM) return refuse(`Type "${RESET_CONFIRM}" to confirm.`, { code: 'confirm_required' });
  if (!(await jira.isSiteAdmin())) return refuse('Only a Jira admin can reset the demo metrics.', { code: 'not_admin' });
  const keys = [LEGACY_AGGREGATE_KEY(pack.packId), AGGREGATE_KEY(pack.packId, 'sample')];
  let removed = 0;
  for (const k of keys) if (await kvs.get(k)) { await kvs.delete(k); removed += 1; }
  log(`resetDemoMetrics removed=${removed}`);
  return { reset: true, removed };
};
