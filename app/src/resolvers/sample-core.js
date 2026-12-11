// "Load sample cases" (P360-57, D-046). First-run helper for a fresh install: creates at most 3 clearly labelled
// SAMPLE DATA cases in the project where the Desk is open, using existing scopes only (read:jira-work, write:jira-work).
// Fictional cases, no personal data (D-009). Idempotent (label + lock), reversible (label-checked removal).
// Jira and KVS are injected; no Forge imports (unit-tested).
import { validateCase } from '../engine/index.js';

export const SAMPLE_LABEL = 'proofpass-sample';
export const SAMPLE_LIMIT = 3;
export const LOCK_SECONDS = 60;
const MARK = 'SAMPLE DATA';
const TYPE_PREFERENCE = ['Task', 'Service request', 'Support', 'Request'];
const SLOT = /^proofpass-sample-[1-3]$/;

// Three fictional cases chosen so that, together, all five rule changes of the AU-500 pack match at least one case.
// Facts only; the label SAMPLE DATA is added by validateCase's envelope below.
export const SAMPLE_CASES = Object.freeze([
  {
    slot: 1, title: 'Sample case A (onshore, current Student visa, family)',
    facts: { pack: 'AU-500', applicationLocation: 'onshore', currentVisa: 'student-500', includesFamilyNow: true, familyJoinLater: true, intakeMonth: '2027-07', coeStatus: 'requested', englishTestStatus: 'result-received', label: MARK,
      universities: [{ id: 'queensland', status: 'applied' }, { id: 'melbourne', status: 'considering' }],
      checklist: { coe: { status: 'verified_by_counsellor', updatedAt: '2026-09-20T03:00:00.000Z', verifiedAt: '2026-09-20T03:00:00.000Z' }, 'english-test': { status: 'collected', updatedAt: '2026-09-20T03:00:00.000Z', verifiedAt: null } } },
  },
  {
    slot: 2, title: 'Sample case B (onshore, another visa)',
    facts: { pack: 'AU-500', applicationLocation: 'onshore', currentVisa: 'other', includesFamilyNow: false, familyJoinLater: false, intakeMonth: '2027-02', coeStatus: 'not-started', englishTestStatus: 'booked', label: MARK,
      universities: [{ id: 'sydney', status: 'considering' }],
      checklist: { 'health-insurance': { status: 'verified_by_counsellor', updatedAt: '2026-09-25T03:00:00.000Z', verifiedAt: '2026-09-25T03:00:00.000Z' } } },
  },
  {
    slot: 3, title: 'Sample case C (offshore, family may join later)',
    facts: { pack: 'AU-500', applicationLocation: 'offshore', currentVisa: 'none', includesFamilyNow: false, familyJoinLater: true, intakeMonth: '2027-07', coeStatus: 'issued', englishTestStatus: 'booked', label: MARK,
      universities: [{ id: 'monash', status: 'applied' }] },
  },
]);

export const sampleSummary = (s) => `SAMPLE DATA – ${s.title} – AU 500 case`;
const slotLabel = (s) => `proofpass-sample-${s.slot}`;
const refuse = (error, code) => ({ ok: false, error, code });

// A Jira issue is a ProofPass sample only if ALL hold: label, summary prefix, and the issue property label.
const isOurSample = (issue) =>
  Array.isArray(issue?.labels) && issue.labels.includes(SAMPLE_LABEL) && String(issue.summary ?? '').startsWith(`${MARK} – `) && issue.caseLabel === MARK;

export const markerKey = (projectKey) => `sample-keys:${projectKey}`;
const KEY_RE = /^[A-Z][A-Z0-9_]{1,9}-[1-9][0-9]{0,8}$/;

// Jira's search index lags behind creation (seen live: 0 results 6 s after creating 3 issues). So the issues this install
// created are remembered in KVS (keys only) and read back DIRECTLY (consistent), then merged with the label search.
export const findSamples = async ({ projectKey, kvs, jira }) => {
  const marked = (await kvs.get(markerKey(projectKey)))?.keys ?? [];
  const direct = (await Promise.all(marked.filter((k) => KEY_RE.test(k) && k.startsWith(`${projectKey}-`)).slice(0, SAMPLE_LIMIT).map((k) => jira.getSample(k).catch(() => null)))).filter(Boolean);
  // Search hits are re-read directly: a deleted issue can linger in the index for a while.
  const hits = (await jira.searchSamples(projectKey).catch(() => [])).slice(0, SAMPLE_LIMIT);
  const searched = (await Promise.all(hits.map((h) => jira.getSample(h.key).catch(() => h)))).filter(Boolean);
  const byKey = new Map();
  for (const i of [...searched, ...direct]) if (isOurSample(i)) byKey.set(i.key, i);
  return [...byKey.values()].slice(0, SAMPLE_LIMIT);
};

export const sampleStatus = async ({ projectKey, kvs, jira }) => {
  const found = await findSamples({ projectKey, kvs, jira });
  return { count: found.length, keys: found.map((i) => i.key) };
};

const pickIssueType = (types) => {
  const usable = (Array.isArray(types) ? types : []).filter((t) => t && !t.subtask && (t.hierarchyLevel ?? 0) === 0);
  for (const name of TYPE_PREFERENCE) { const hit = usable.find((t) => t.name === name); if (hit) return hit; }
  return usable[0] ?? null;
};

export const loadSampleCases = async ({ pack, projectKey, kvs, now, log = () => {}, jira }) => {
  const lockKey = `sample-lock:${projectKey}`;
  if (!(await kvs.setIfAbsent(lockKey, { at: now() }, LOCK_SECONDS))) return refuse('Sample cases are already being created. Wait a moment and reload.', 'in_progress');
  try {
    const existing = await findSamples({ projectKey, kvs, jira });
    const haveSlots = new Set(existing.flatMap((i) => i.labels.filter((l) => SLOT.test(l))));
    const todo = SAMPLE_CASES.filter((s) => !haveSlots.has(slotLabel(s))).slice(0, Math.max(0, SAMPLE_LIMIT - existing.length));
    if (todo.length === 0) return { ok: true, created: [], existing: existing.map((i) => i.key), message: 'Sample cases are already loaded. Nothing was created.' };
    const type = pickIssueType(await jira.listIssueTypes(projectKey));
    if (!type) return refuse('This project has no issue type ProofPass can use for sample cases.', 'no_issue_type');
    const created = [];
    for (const s of todo) {
      const v = validateCase(s.facts, { packId: pack.packId, caseSchema: pack.caseSchema, checklistItems: pack.checklist ?? [], universities: pack.universities ?? null });
      if (!v.ok) return refuse('A built-in sample case is invalid. Nothing more was created.', 'invalid_sample');
      const r = await jira.createIssue({
        fields: {
          project: { key: projectKey }, issuetype: { id: type.id }, summary: sampleSummary(s), labels: [SAMPLE_LABEL, slotLabel(s), 'SAMPLE_DATA'],
          description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'SAMPLE DATA created by ProofPass for a first look. Fictional case, no personal data. Remove it from Today\'s Desk with "Remove sample cases".' }] }] },
        },
        properties: [{ key: 'proofpass.case', value: v.value }],
      });
      if (!r.ok || !r.key) {
        log(`loadSampleCases create failed HTTP ${r.status}`);
        return { ok: false, created, code: 'create_failed', error: `Jira refused to create a sample case (HTTP ${r.status}). ${created.length ? `${created.length} sample case(s) were created before this; remove them with "Remove sample cases".` : 'Nothing was created.'}` };
      }
      created.push(r.key);
      await kvs.set(markerKey(projectKey), { keys: [...existing.map((i) => i.key), ...created].slice(0, SAMPLE_LIMIT) });
    }
    log(`loadSampleCases created=${created.length}`);
    return { ok: true, created, existing: existing.map((i) => i.key), message: `${created.length} sample case${created.length === 1 ? '' : 's'} created, labelled SAMPLE DATA. They can take a few seconds to appear on the Desk; reload if the list is still empty.` };
  } finally {
    await kvs.delete(lockKey).catch(() => {});
  }
};

export const removeSampleCases = async ({ projectKey, kvs, now, log = () => {}, jira }) => {
  const lockKey = `sample-lock:${projectKey}`;
  if (!(await kvs.setIfAbsent(lockKey, { at: now() }, LOCK_SECONDS))) return refuse('Sample cases are being changed. Wait a moment and reload.', 'in_progress');
  try {
    const found = await findSamples({ projectKey, kvs, jira });
    const removed = [];
    const failed = [];
    for (const i of found) {
      const r = await jira.deleteIssue(i.key);
      (r.ok || r.status === 404 ? removed : failed).push(i.key);
    }
    if (!failed.length) await kvs.delete(markerKey(projectKey));
    log(`removeSampleCases removed=${removed.length} failed=${failed.length}`);
    if (failed.length) return { ok: false, removed, failed, code: 'delete_failed', error: `Jira did not allow deleting ${failed.join(', ')}. Ask a project admin to delete issues with the label ${SAMPLE_LABEL}.` };
    return { ok: true, removed, message: removed.length ? `${removed.length} sample case${removed.length === 1 ? '' : 's'} removed.` : 'There were no ProofPass sample cases to remove.' };
  } finally {
    await kvs.delete(lockKey).catch(() => {});
  }
};
