// Confluence source dossier (PHASE 0 SPIKE). Pure: builds storage-format XHTML from
// public source records only and plans an idempotent write. No personal data (D-009).
import { SOURCES } from './sources.js';

export const DOSSIER_SPACE_KEY = 'PPDOS';
export const DOSSIER_TITLE = 'SAMPLE DATA – Source dossier: AU Student visa 500';

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const buildDossierBody = (records) => {
  const byId = new Map((Array.isArray(records) ? records : []).map((r) => [r?.sourceId, r]));
  const rows = SOURCES.map((s) => {
    const r = byId.get(s.sourceId);
    const status = r ? esc(r.httpStatus) : 'not checked yet';
    return (
      `<tr><td>${esc(s.sourceId)}</td><td>${esc(s.title)}</td>` +
      `<td><a href="${esc(s.url)}">${esc(s.url)}</a></td>` +
      `<td>${status}</td><td><code>${r?.sha256 ? esc(r.sha256) : '-'}</code></td>` +
      `<td>${r?.fetchedAt ? esc(r.fetchedAt) : '-'}</td></tr>`
    );
  }).join('');
  return (
    '<p><strong>SAMPLE DATA – PHASE 0 SPIKE.</strong> Written by the ProofPass Forge app. ' +
    'Official Australian Department of Home Affairs sources for the Student visa (subclass 500) pack. ' +
    'Hash = SHA-256 of normalised main page text. No personal data.</p>' +
    '<table><tbody><tr><th>Source</th><th>Title</th><th>URL</th><th>HTTP</th><th>SHA-256</th><th>Fetched at (UTC)</th></tr>' +
    rows +
    '</tbody></table>'
  );
};

export const planDossierWrite = (existingPage, newBody) => {
  if (!existingPage) return { action: 'create' };
  const current = existingPage?.body?.storage?.value;
  const version = existingPage?.version?.number ?? 1;
  if (current === newBody) return { action: 'noop', pageId: String(existingPage.id), version };
  return { action: 'update', pageId: String(existingPage.id), nextVersion: version + 1 };
};
