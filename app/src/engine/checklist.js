// Evidence checklist per case. Pure, generic: the items come from the pack (pack.checklist), each with a
// sourceId and a verbatim official quote that tools/build-pack.mjs machine-verifies.
// The counsellor sets a STATUS only; no file, no document content and no figure is ever stored (D-009).
// Status lives in the case's Jira issue property next to the facts (D-014).
//
// Stored entry := { status: not_started|collected|verified_by_counsellor, updatedAt: ISO, verifiedAt: ISO|null }
// Display status adds re_verify, derived (never stored) and deterministic:
//   a verified item becomes re_verify when its linked source's evidence changed AFTER verifiedAt:
//   - a confirmed rule change on that source took effect after the verified date (date comparison), or
//   - a successful live check saw the page fingerprint change after verifiedAt, or
//   - the item's own official quote was missing at the last successful check.

export const CHECKLIST_STATUSES = Object.freeze(['not_started', 'collected', 'verified_by_counsellor']);
export const DISPLAY_STATUSES = Object.freeze([...CHECKLIST_STATUSES, 're_verify']);
const ISO = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));
const ENTRY_KEYS = ['status', 'updatedAt', 'verifiedAt'];

export const validateChecklistRecord = (checklist, items) => {
  if (checklist === null || typeof checklist !== 'object' || Array.isArray(checklist)) return ['checklist: must be an object'];
  const ids = new Set(items.map((i) => i.itemId));
  const errors = [];
  for (const [itemId, entry] of Object.entries(checklist)) {
    if (!ids.has(itemId)) { errors.push(`checklist.${itemId}: unknown item`); continue; }
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) { errors.push(`checklist.${itemId}: must be an object`); continue; }
    const extra = Object.keys(entry).filter((k) => !ENTRY_KEYS.includes(k));
    if (extra.length) errors.push(`checklist.${itemId}: unexpected keys`);
    if (!CHECKLIST_STATUSES.includes(entry.status)) errors.push(`checklist.${itemId}.status: one of ${CHECKLIST_STATUSES.join('|')}`);
    if (!ISO(entry.updatedAt)) errors.push(`checklist.${itemId}.updatedAt: ISO time required`);
    if (entry.status === 'verified_by_counsellor' ? !ISO(entry.verifiedAt) : entry.verifiedAt !== null) {
      errors.push(`checklist.${itemId}.verifiedAt: ISO time when verified, otherwise null`);
    }
  }
  return errors;
};

// Pure state transition. `now` is SERVER time (never from the client).
export const applyChecklistUpdate = ({ checklist, items, itemId, status, now }) => {
  if (!items.some((i) => i.itemId === itemId)) throw new Error('unknown checklist item');
  if (!CHECKLIST_STATUSES.includes(status)) throw new Error('invalid checklist status');
  if (!ISO(now)) throw new Error('invalid time');
  return {
    ...(checklist ?? {}),
    [itemId]: { status, updatedAt: now, verifiedAt: status === 'verified_by_counsellor' ? now : null },
  };
};

// Evidence events per source, from (a) confirmed rule changes and (b) source states written by live checks.
// changes: ChangeEvents (with ruleId, effectiveFrom); sourceStates: { [sourceId]: { fingerprintChangedAt } }.
export const sourceEvidenceEvents = ({ pack, changes = [], sourceStates = {} }) => {
  const ruleSource = new Map(pack.rules.map((r) => [r.ruleId, r.sourceId]));
  const out = {};
  for (const s of pack.sources) out[s.sourceId] = [];
  for (const c of changes) {
    const sid = ruleSource.get(c.ruleId);
    if (sid && /^\d{4}-\d{2}-\d{2}$/.test(c.effectiveFrom ?? '')) out[sid].push({ kind: 'rule_effective', date: c.effectiveFrom, ruleId: c.ruleId });
  }
  for (const [sid, st] of Object.entries(sourceStates)) {
    if (out[sid] && ISO(st?.fingerprintChangedAt)) out[sid].push({ kind: 'page_changed', at: st.fingerprintChangedAt });
  }
  return out;
};

const eventAfter = (e, verifiedAt) =>
  e.kind === 'rule_effective' ? verifiedAt.slice(0, 10) < e.date : Date.parse(e.at) > Date.parse(verifiedAt);

const eventText = (e) => (e.kind === 'rule_effective' ? `an official rule change took effect on ${e.date}` : `the official page changed (seen ${e.at.slice(0, 10)})`);

export const checklistItemView = ({ item, entry, events = [], itemEvidenceState = null }) => {
  const status = entry?.status ?? 'not_started';
  const verifiedAt = status === 'verified_by_counsellor' ? entry.verifiedAt : null;
  let displayStatus = status;
  let reVerifyReason = null;
  if (status === 'verified_by_counsellor') {
    if (itemEvidenceState === 'quote_missing') {
      displayStatus = 're_verify';
      reVerifyReason = 'The official wording for this item was not found at the last successful check.';
    } else {
      // One entry per distinct date/time: several rule changes taking effect the same day read as one event.
      const seen = new Set();
      const later = events.filter((e) => eventAfter(e, verifiedAt)).filter((e) => {
        const k = e.kind === 'rule_effective' ? `r:${e.date}` : `p:${e.at}`;
        return seen.has(k) ? false : seen.add(k);
      });
      if (later.length) {
        displayStatus = 're_verify';
        reVerifyReason = `Verified on ${verifiedAt.slice(0, 10)}, but ${eventText(later[0])}${later.length > 1 ? ` (+${later.length - 1} more)` : ''}.`;
      }
    }
  }
  return {
    itemId: item.itemId,
    title: item.title,
    guidance: item.guidance ?? null,
    sourceId: item.sourceId,
    evidence: { url: item.evidence.url, label: item.evidence.label, quote: item.evidence.quote },
    status,
    displayStatus,
    updatedAt: entry?.updatedAt ?? null,
    verifiedAt,
    reVerifyReason,
  };
};

export const checklistView = ({ items, checklist, events = {}, sourceStates = {} }) =>
  items.map((item) => checklistItemView({
    item,
    entry: checklist?.[item.itemId],
    events: events[item.sourceId] ?? [],
    itemEvidenceState: sourceStates[item.sourceId]?.itemStates?.[item.itemId] ?? null,
  }));
