// Confluence source dossier (P360-15). Pure: builds storage-format XHTML from PUBLIC pack data and
// source states only, and plans an idempotent write. No personal data, no case keys (D-009).
// A new page version is written only when the content SIGNATURE changes: pack version, each source's
// confirmed fingerprint and check status, and each rule change's evidence state. Check times alone
// (e.g. a re-check with the same result) never create a new version.
import { sha256Hex } from '../engine/index.js';
import { buildTimeText } from './build-time.js';

export const DOSSIER_SPACE_KEY = 'PPDOS';
export const DOSSIER_TITLE = 'SAMPLE DATA – Source dossier: AU Student visa 500';
const SIG_PREFIX = 'ProofPass content signature: ';

export const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const sourceStatus = (st) => (st?.buildTimeCapturedAt && !st.lastConfirmedAt ? buildTimeText(st.buildTimeCapturedAt) : !st || (!st.lastConfirmedAt && !st.lastAttempt) ? 'not checked yet' : st.lastAttempt && !st.lastAttempt.ok ? `live check failed (${st.lastAttempt.reason})` : 'confirmed');

export const dossierSignature = ({ pack, sourceStates = {}, changes = [] }) =>
  sha256Hex(JSON.stringify({
    pack: `${pack.packId}@${pack.packVersion}`,
    sources: pack.sources.map((s) => [s.sourceId, sourceStates[s.sourceId]?.lastConfirmedSha256 ?? null, sourceStatus(sourceStates[s.sourceId])]),
    changes: [...changes].map((c) => [c.changeId, c.lastEvidenceState ?? c.evidenceState ?? null]).sort(),
  })).slice(0, 16);

export const buildDossierBody = ({ pack, sourceStates = {}, changes = [] }) => {
  const signature = dossierSignature({ pack, sourceStates, changes });
  const sourceRows = pack.sources.map((s) => {
    const st = sourceStates[s.sourceId];
    return `<tr><td>${esc(s.sourceId)}</td><td>${esc(s.title)}</td><td><a href="${esc(s.url)}">${esc(s.url)}</a></td>` +
      `<td>${esc(sourceStatus(st))}</td><td>${st?.lastConfirmedAt ? esc(st.lastConfirmedAt) : '-'}</td>` +
      `<td><code>${st?.lastConfirmedSha256 ? esc(st.lastConfirmedSha256.slice(0, 12)) : '-'}</code></td></tr>`;
  }).join('');
  const changeById = new Map(changes.map((c) => [c.ruleId, c]));
  const ruleRows = pack.rules.map((r) => {
    const arch = r.versions.filter((v) => v.status === 'archived').at(-1);
    const live = r.versions.find((v) => v.status === 'live');
    const c = changeById.get(r.ruleId);
    const archivedAt = pack.snapshots.find((s) => s.snapshotId === arch?.evidence.snapshotId)?.archivedAt;
    return `<tr><td>${esc(r.ruleId)}</td><td>${esc(r.title)}</td>` +
      `<td>${r.status === 'needs_counsellor_confirmation' ? 'Needs counsellor confirmation' : 'Verified quote'}</td>` +
      `<td>${arch ? `<p><strong>ARCHIVED SNAPSHOT</strong> (archived ${esc(String(archivedAt ?? '').slice(0, 10))})</p><blockquote>${esc(arch.evidence.quote)}</blockquote><p><a href="${esc(arch.evidence.url)}">archived page</a></p>` : '-'}</td>` +
      `<td>${live ? `<p><strong>OFFICIAL SOURCE</strong> (from ${esc(live.effectiveFrom ?? 'date not stated')})</p><blockquote>${esc(live.evidence.quote)}</blockquote><p><a href="${esc(live.evidence.url)}">official page</a></p>` : '-'}</td>` +
      `<td>${c?.basis ? esc(buildTimeText(c.buildTimeCapturedAt)) : c ? `confirmed on the live page; last confirmed ${esc(c.lastConfirmedAt)}${c.lastEvidenceState === 'quote_missing' ? ' (wording not found at the last check)' : ''}` : 'not confirmed yet'}</td></tr>`;
  }).join('');
  const checklistRows = (pack.checklist ?? []).map((i) =>
    `<tr><td>${esc(i.title)}</td><td>${esc(i.sourceId)}</td><td><blockquote>${esc(i.evidence.quote)}</blockquote></td></tr>`).join('');
  return (
    '<p><strong>SAMPLE DATA.</strong> Written by the ProofPass Forge app from public official sources only. No personal data, no case data. ' +
    'A match in ProofPass means "needs counsellor review", never an outcome. Not legal or immigration advice.</p>' +
    `<p>Pack ${esc(pack.packId)} v${esc(pack.packVersion)} – ${esc(pack.title)}.</p>` +
    '<h2>Official sources</h2><table><tbody><tr><th>Source</th><th>Title</th><th>URL</th><th>Status</th><th>Last confirmed (UTC)</th><th>Fingerprint (SHA-256, 12)</th></tr>' + sourceRows + '</tbody></table>' +
    '<h2>Rules (verbatim official quotes)</h2><table><tbody><tr><th>Rule</th><th>Title</th><th>Status</th><th>Before</th><th>Now</th><th>Live confirmation</th></tr>' + ruleRows + '</tbody></table>' +
    '<h2>Evidence checklist items</h2><table><tbody><tr><th>Item</th><th>Source</th><th>Official quote</th></tr>' + checklistRows + '</tbody></table>' +
    `<p><em>${SIG_PREFIX}${signature}</em></p>`
  );
};

// existingPage: Confluence page with body.storage.value and version.number (or null).
export const planDossierWrite = (existingPage, newBody) => {
  if (!existingPage) return { action: 'create' };
  const current = String(existingPage?.body?.storage?.value ?? '');
  const version = existingPage?.version?.number ?? 1;
  const sig = (body) => body.match(/ProofPass content signature: ([0-9a-f]{16})/)?.[1] ?? null;
  if (sig(newBody) && sig(current) === sig(newBody)) return { action: 'noop', pageId: String(existingPage.id), version };
  return { action: 'update', pageId: String(existingPage.id), nextVersion: version + 1 };
};
