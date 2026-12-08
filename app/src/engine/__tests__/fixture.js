// Synthetic, jurisdiction-neutral test pack (not a real rule set).
import { quoteHash } from '../pack.js';

export const OLD_TEXT = 'Intro. You may lodge from any location before the change. Members may be added. Footer.';
export const NEW_TEXT = 'Intro. From 1 January 2030, most applications must be lodged from outside. Members can no longer be added. Footer.';
export const SHA_OLD = 'a'.repeat(64);
export const SHA_NEW = 'b'.repeat(64);

const ev = (snapshotId, url, quote, label, capturedAt) => ({ snapshotId, url, quote, quoteHash: quoteHash(quote), capturedAt, label });
const ARCH_URL = 'https://archive.example.org/web/1/https://gov.example.org/page';
const LIVE_URL = 'https://gov.example.org/page';

export const makePack = () => ({
  packId: 'XX-TEST',
  packVersion: '0.1.0',
  allowedHosts: ['gov.example.org'],
  caseSchema: {
    facts: {
      location: { type: 'enum', values: ['inside', 'outside', 'unknown'] },
      holds: { type: 'enum', values: ['none', 'same', 'other', 'unknown'] },
      withMembers: { type: 'boolean', nullable: true },
      startMonth: { type: 'month', nullable: true },
    },
  },
  sources: [{ sourceId: 'XX-S1', title: 'Test page', url: LIVE_URL }],
  snapshots: [
    { snapshotId: 'XX-S1-arch', sourceId: 'XX-S1', url: ARCH_URL, label: 'ARCHIVED SNAPSHOT', archivedAt: '2029-11-30T00:00:00Z', capturedAt: '2029-12-01T00:00:00Z', sha256: SHA_OLD, parserVersion: 'p1-text-v2' },
    { snapshotId: 'XX-S1-live', sourceId: 'XX-S1', url: LIVE_URL, label: 'OFFICIAL SOURCE', capturedAt: '2030-02-01T00:00:00Z', sha256: SHA_NEW, parserVersion: 'p1-text-v2' },
  ],
  reviewNotes: [],
  rules: [
    {
      ruleId: 'XX-R1-LOCATION',
      title: 'Lodgement location',
      sourceId: 'XX-S1',
      status: 'verified',
      severity: 'high',
      appliesWhen: { fact: 'location', op: 'eq', value: 'inside' },
      checklistImpacts: [{ itemId: 'confirm-location', text: 'Counsellor to confirm location' }],
      versions: [
        { versionId: 'v-old', status: 'archived', effectiveFrom: null, evidence: ev('XX-S1-arch', ARCH_URL, 'You may lodge from any location before the change.', 'ARCHIVED SNAPSHOT', '2029-12-01T00:00:00Z') },
        { versionId: 'v-new', status: 'live', effectiveFrom: '2030-01-01', evidence: ev('XX-S1-live', LIVE_URL, 'From 1 January 2030, most applications must be lodged from outside.', 'OFFICIAL SOURCE', '2030-02-01T00:00:00Z') },
      ],
    },
    {
      ruleId: 'XX-R2-MEMBERS',
      title: 'Adding members',
      sourceId: 'XX-S1',
      status: 'needs_counsellor_confirmation',
      confirmationReason: 'Exemptions are not modelled',
      severity: 'medium',
      appliesWhen: { all: [{ fact: 'withMembers', op: 'eq', value: true }, { fact: 'holds', op: 'in', value: ['same', 'other'] }] },
      checklistImpacts: [{ itemId: 'confirm-members', text: 'Counsellor to confirm members' }],
      versions: [
        { versionId: 'v-old', status: 'archived', effectiveFrom: null, evidence: ev('XX-S1-arch', ARCH_URL, 'Members may be added. Footer.', 'ARCHIVED SNAPSHOT', '2029-12-01T00:00:00Z') },
        { versionId: 'v-new', status: 'live', effectiveFrom: '2030-01-01', evidence: ev('XX-S1-live', LIVE_URL, 'Members can no longer be added.', 'OFFICIAL SOURCE', '2030-02-01T00:00:00Z') },
      ],
    },
    {
      ruleId: 'XX-R3-UNCHANGED',
      title: 'Unchanged text',
      sourceId: 'XX-S1',
      status: 'verified',
      severity: 'low',
      appliesWhen: { fact: 'location', op: 'eq', value: 'outside' },
      checklistImpacts: [],
      versions: [
        { versionId: 'v-old', status: 'archived', effectiveFrom: null, evidence: ev('XX-S1-arch', ARCH_URL, 'Intro. You may lodge from any', 'ARCHIVED SNAPSHOT', '2029-12-01T00:00:00Z') },
        { versionId: 'v-new', status: 'live', effectiveFrom: null, evidence: ev('XX-S1-live', LIVE_URL, 'Intro. You may lodge from any', 'OFFICIAL SOURCE', '2030-02-01T00:00:00Z') },
      ],
    },
  ],
});

export const liveCheck = (overrides = {}) => ({
  sourceId: 'XX-S1', ok: true, httpStatus: 200, blocked: false, text: NEW_TEXT, sha256: SHA_NEW, checkedAt: '2030-02-02T00:00:00Z', ...overrides,
});

export const fullCase = (over = {}) => ({ pack: 'XX-TEST', label: 'SAMPLE DATA', location: 'inside', holds: 'none', withMembers: false, startMonth: '2030-07', ...over });
