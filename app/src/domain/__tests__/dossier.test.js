import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOSSIER_TITLE, DOSSIER_SPACE_KEY, buildDossierBody, planDossierWrite, dossierSignature } from '../dossier.js';
import pack from '../../packs/au-500.pack.js';

const st = (sha, at, ok = true, reason = null) => ({
  'AU500-S1': { sourceId: 'AU500-S1', lastConfirmedAt: at, lastConfirmedSha256: sha, lastAttemptAt: at, lastAttempt: { ok, reason } },
  'AU500-S2': { sourceId: 'AU500-S2', lastConfirmedAt: at, lastConfirmedSha256: 'b'.repeat(64), lastAttemptAt: at, lastAttempt: { ok: true, reason: null } },
});
const changes = [{ changeId: 'chg-1', ruleId: 'AU500-R1-ONSHORE-LODGEMENT', lastConfirmedAt: '2026-12-08T01:00:00Z', lastEvidenceState: 'quote_present' }];
const page = (body, n = 3) => ({ id: '42', version: { number: n }, body: { storage: { value: body } } });

test('title and space are fixed and labelled SAMPLE DATA', () => {
  assert.equal(DOSSIER_TITLE, 'SAMPLE DATA – Source dossier: AU Student visa 500');
  assert.equal(DOSSIER_SPACE_KEY, 'PPDOS');
});

test('body: sources, rules table with ARCHIVED SNAPSHOT and OFFICIAL SOURCE quotes, checklist quotes, no case data', () => {
  const body = buildDossierBody({ pack, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z'), changes });
  for (const s of pack.sources) assert.ok(body.includes(s.url));
  for (const r of pack.rules) {
    assert.ok(body.includes(r.ruleId));
    for (const v of r.versions) assert.ok(body.includes(v.evidence.quote.replace(/"/g, '&quot;')), `${r.ruleId} ${v.versionId}`);
  }
  for (const i of pack.checklist) assert.ok(body.includes(i.evidence.quote));
  assert.match(body, /ARCHIVED SNAPSHOT<\/strong> \(archived 2026-09-15\)/);
  assert.match(body, /OFFICIAL SOURCE<\/strong> \(from 2026-10-02\)/);
  assert.match(body, /Needs counsellor confirmation/);
  assert.match(body, /aaaaaaaaaaaa/);
  assert.doesNotMatch(body, /ADV-\d|PHASE 0|ineligible|eligible for/);
});

test('signature ignores check times; changes with fingerprint, status, pack version or change state', () => {
  const a = dossierSignature({ pack, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z'), changes });
  assert.equal(dossierSignature({ pack, sourceStates: st('a'.repeat(64), '2026-12-09T10:00:00Z'), changes }), a, 'time only');
  assert.notEqual(dossierSignature({ pack, sourceStates: st('c'.repeat(64), '2026-12-08T10:00:00Z'), changes }), a, 'hash');
  assert.notEqual(dossierSignature({ pack, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z', false, 'HTTP 403'), changes }), a, 'status');
  assert.notEqual(dossierSignature({ pack: { ...pack, packVersion: '9.9.9' }, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z'), changes }), a, 'pack');
  assert.notEqual(dossierSignature({ pack, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z'), changes: [{ ...changes[0], lastEvidenceState: 'quote_missing' }] }), a, 'change');
});

test('plan: create when absent; noop when only times changed; update (version + 1) when signature changed or page has no signature', () => {
  const b1 = buildDossierBody({ pack, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z'), changes });
  const b2 = buildDossierBody({ pack, sourceStates: st('a'.repeat(64), '2026-12-09T10:00:00Z'), changes });
  const b3 = buildDossierBody({ pack, sourceStates: st('c'.repeat(64), '2026-12-09T10:00:00Z'), changes });
  assert.deepEqual(planDossierWrite(null, b1), { action: 'create' });
  assert.notEqual(b1, b2);
  assert.deepEqual(planDossierWrite(page(b1), b2), { action: 'noop', pageId: '42', version: 3 });
  assert.deepEqual(planDossierWrite(page(b1), b3), { action: 'update', pageId: '42', nextVersion: 4 });
  assert.deepEqual(planDossierWrite(page('<p>old Phase 0 page</p>'), b1), { action: 'update', pageId: '42', nextVersion: 4 });
});

test('missing source states render as "not checked yet"; failed check is shown with its reason', () => {
  assert.match(buildDossierBody({ pack, sourceStates: {}, changes: [] }), /not checked yet/);
  assert.match(buildDossierBody({ pack, sourceStates: st('a'.repeat(64), '2026-12-08T10:00:00Z', false, 'blocked by the site, HTTP 403'), changes }), /live check failed \(blocked by the site, HTTP 403\)/);
});

test('build-time change (D-042): the dossier says build-time capture, never "confirmed on the live page" or "last confirmed null"', () => {
  const at = '2026-12-08T01:35:58.315Z';
  const changes = pack.rules.map((r) => ({ ruleId: r.ruleId, lastConfirmedAt: null, lastEvidenceState: 'build_time_capture', basis: 'build-time capture', buildTimeCapturedAt: at }));
  const sourceStates = { 'AU500-S1': { lastConfirmedAt: null, lastAttempt: { ok: false, reason: 'blocked by the site (HTTP 403)' }, buildTimeCapturedAt: at } };
  const body = buildDossierBody({ pack, sourceStates, changes });
  assert.match(body, /Verified from the official page at build time on 2026-12-08; the live check is blocked by the site/);
  assert.doesNotMatch(body, /confirmed on the live page|last confirmed null/);
});
