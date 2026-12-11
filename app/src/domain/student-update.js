// Deterministic student update drafts (Phase 2 Part 2). Built ONLY from the pack templates, the case's current
// CONFIRMED Decision Receipts, its checklist and the official sources. No AI, no outcome wording (D-009).
// Nothing here publishes: publishing is a separate, explicit counsellor action.
import { STUDENT_DISCLAIMER } from '../engine/index.js';
import { GREETINGS } from './config.js';

export const DRAFT_LABEL = 'Draft — needs counsellor approval';
const day = (iso) => (iso ? String(iso).slice(0, 10) : null);

// c: a case from buildDesk; sources: desk.sources; variant: 'english' | 'simple'.
export const buildStudentDraft = ({ pack, c, sources = [], variant = 'english', consultancyName = '', greetingStyle = 'default', signOff = '' }) => {
  const su = pack.studentUpdate;
  const v = variant === 'simple' ? 'simple' : 'english';
  const t = su.variants[v];
  const confirmed = (c.receipts ?? []).filter((r) => r.status === 'current' && r.decision === 'confirmed');
  const byRule = new Map();
  for (const r of confirmed) if (!byRule.has(r.ruleId)) byRule.set(r.ruleId, r);
  const topics = [...byRule.keys()].map((ruleId) => su.topics[ruleId]?.[v]).filter(Boolean);
  const checklist = (c.checklist ?? []).filter((i) => su.checklistStatus[i.displayStatus]).map((i) => `- ${i.title}: ${su.checklistStatus[i.displayStatus][v]}`);

  const citations = [];
  const seen = new Set();
  const buildTimeAt = new Map(); // url -> capture date, when the official wording comes from the build-time capture (D-042)
  const add = (title, url, lastConfirmedAt, capturedAt = null) => { if (!seen.has(url)) { seen.add(url); citations.push({ title, url, lastConfirmedAt: lastConfirmedAt ?? null }); if (capturedAt) buildTimeAt.set(url, capturedAt); } };
  for (const r of byRule.values()) {
    const live = r.evidence.find((e) => e.label === 'OFFICIAL SOURCE');
    const rule = pack.rules.find((x) => x.ruleId === r.ruleId);
    const src = pack.sources.find((s) => s.sourceId === rule?.sourceId);
    const ver = rule?.versions.find((v) => v.versionId === r.ruleVersion);
    if (live) add(src?.title ?? 'Official page', live.url, live.lastConfirmedAt, live.lastConfirmedAt ? null : ver?.evidence?.capturedAt ?? null);
  }
  if (!citations.length) for (const s of pack.sources) add(s.title, s.url, sources.find((x) => x.sourceId === s.sourceId)?.lastConfirmedAt ?? null);

  const lines = [
    ...(c.sampleData ? ['SAMPLE DATA.'] : []),
    ...(consultancyName ? [`From ${consultancyName}.`] : []),
    ...(GREETINGS[greetingStyle]?.text ? [GREETINGS[greetingStyle].text] : []),
    t.intro.replace('{requestKey}', c.requestKey),
    '',
    ...(topics.length ? [t.reviewedHeading, ...topics.map((x) => `- ${x}`)] : [t.nothingReviewed]),
    ...(checklist.length ? ['', t.checklistHeading, ...checklist] : []),
    '',
    t.nextStep,
    '',
    t.sourcesHeading,
    ...citations.map((x) => `- ${x.title}: ${x.url}${x.lastConfirmedAt ? ` (last confirmed ${day(x.lastConfirmedAt)})` : buildTimeAt.has(x.url) ? ` (verified from the official page at build time on ${day(buildTimeAt.get(x.url))})` : ''}`),
    ...(signOff ? ['', signOff] : []),
    '',
    STUDENT_DISCLAIMER,
  ];
  return {
    requestKey: c.requestKey,
    variant: v,
    language: t.language,
    title: t.title,
    label: DRAFT_LABEL,
    text: lines.join('\n'),
    citations,
    receiptIds: [...byRule.values()].map((r) => r.receiptId),
    published: false,
  };
};

// Prompt for the optional Telugu translation (opened in Rovo by the counsellor; the result is pasted back and reviewed).
export const translatePrompt = (englishText) =>
  'Translate the following counsellor-approved update into Telugu for the student. Translate only: do not add, remove or '
  + 'change any information, do not add advice, and keep the request key, links and dates exactly as they are.\n\n'
  + englishText;
