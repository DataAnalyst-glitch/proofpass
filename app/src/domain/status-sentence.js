// Deterministic freshness wording (P360-57, D-045). Code decides, the agent repeats this sentence verbatim.
// The word "live" appears only when a live check succeeded; a build-time capture is never "last confirmed".
import { buildTimeText, dayOf } from './build-time.js';

const when = (iso) => (iso ? `${dayOf(iso)} ${String(iso).slice(11, 16)} UTC` : 'an unknown time');

// s: { latestLiveCheck:{status,at,httpStatus,reason}, lastConfirmed:{at,basis}|null, buildTimeCapture:{capturedAt}|null, staleReason }
export const statusSentence = (s) => {
  const la = s.latestLiveCheck ?? { status: 'not_run', at: null };
  const lc = s.lastConfirmed ?? null;
  const bt = s.buildTimeCapture?.capturedAt ?? null;
  const btTail = bt ? ` ${buildTimeText(bt).replace('; the live check is blocked by the site', '')}. This is not a live check.` : '';
  if (la.status === 'ok' && lc) {
    if (lc.basis !== 'live check') return `Last confirmed on ${when(lc.at)} by an earlier impact check, not by a live read of the page.`;
    if (s.staleReason === 'older_than_7_days') return `Last confirmed by a live check on ${when(lc.at)}, more than 7 days ago. This source needs a new live check, so it may be out of date.`;
    return `Live check on ${when(la.at)} succeeded: the official page was read and confirmed.`;
  }
  if (la.status === 'blocked' || la.status === 'failed') {
    const verb = la.status === 'blocked' ? `was blocked by the site${Number.isInteger(la.httpStatus) ? ` (HTTP ${la.httpStatus})` : ''}` : 'did not complete';
    if (lc) {
      const old = s.staleReason === 'older_than_7_days' ? ' That result is more than 7 days old, so this source needs a new live check.' : '';
      return `The latest live check on ${when(la.at)} ${verb}. The last confirmed result is from ${when(lc.at)}${lc.basis === 'live check' ? '' : ' (earlier impact check)'}; ProofPass keeps using it.${old}`;
    }
    if (la.status === 'blocked') {
      return bt
        ? `${buildTimeText(bt)}. The latest live check on ${when(la.at)} ${verb}. This is not a live check.`
        : `The latest live check on ${when(la.at)} ${verb}, and ProofPass has no confirmed result or build-time capture for this source.`;
    }
    return `The live check on ${when(la.at)} ${verb} and this source has never been confirmed live.${btTail}`;
  }
  return `This source has not been checked yet.${btTail}`;
};
