import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOSSIER_TITLE, DOSSIER_SPACE_KEY, buildDossierBody, planDossierWrite } from '../dossier.js';

const records = [
  {
    sourceId: 'AU500-S1',
    url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500',
    fetchedAt: '2026-12-08T10:00:00.000Z',
    httpStatus: 200,
    sha256: 'a'.repeat(64),
  },
  {
    sourceId: 'AU500-S2',
    url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/changes-to-student-visa-application-rules-500-590',
    fetchedAt: '2026-12-08T10:00:01.000Z',
    httpStatus: 200,
    sha256: 'b'.repeat(64),
  },
];

test('title and space are fixed and labelled SAMPLE DATA', () => {
  assert.equal(DOSSIER_TITLE, 'SAMPLE DATA – Source dossier: AU Student visa 500');
  assert.equal(DOSSIER_SPACE_KEY, 'PPDOS');
});

test('body contains both URLs, hashes, fetchedAt and PHASE 0 SPIKE label', () => {
  const body = buildDossierBody(records);
  for (const r of records) {
    assert.ok(body.includes(r.url), `missing ${r.url}`);
    assert.ok(body.includes(r.sha256), 'missing hash');
    assert.ok(body.includes(r.fetchedAt), 'missing fetchedAt');
  }
  assert.ok(body.includes('PHASE 0 SPIKE'));
  assert.ok(body.includes('SAMPLE DATA'));
});

test('body escapes markup from untrusted values', () => {
  const body = buildDossierBody([{ ...records[0], sha256: '<script>alert(1)</script>' }]);
  assert.equal(body.includes('<script>'), false);
  assert.ok(body.includes('&lt;script&gt;'));
});

test('body never contains personal-data fields even if present on input', () => {
  const body = buildDossierBody([{ ...records[0], reporter: 'Customer A Name', accountId: 'qm:secret', email: 'x@y.z' }]);
  for (const s of ['Customer A Name', 'qm:secret', 'x@y.z']) assert.equal(body.includes(s), false);
});

test('body is deterministic for the same records (stable for no-op detection)', () => {
  assert.equal(buildDossierBody(records), buildDossierBody(records));
});

test('missing records render as "not checked yet" rather than failing', () => {
  const body = buildDossierBody([]);
  assert.ok(body.includes('not checked yet'));
});

test('plan: create when no page exists', () => {
  assert.deepEqual(planDossierWrite(null, '<p>x</p>'), { action: 'create' });
});

test('plan: update with next version when content differs', () => {
  const existing = { id: '123', version: { number: 4 }, body: { storage: { value: '<p>old</p>' } } };
  assert.deepEqual(planDossierWrite(existing, '<p>new</p>'), { action: 'update', pageId: '123', nextVersion: 5 });
});

test('plan: no-op when content is unchanged (never duplicates, never bumps version)', () => {
  const existing = { id: '123', version: { number: 4 }, body: { storage: { value: '<p>same</p>' } } };
  assert.deepEqual(planDossierWrite(existing, '<p>same</p>'), { action: 'noop', pageId: '123', version: 4 });
});
