// R1 fallback (D-042): when the live check of a source is blocked by the site and no live confirmation exists,
// the pack's own evidence (captured from the official page when the pack was built) is used, and labelled as such.
// It is NEVER called "live" and never has a "last confirmed" time.
export const BUILD_TIME_BASIS = 'build-time capture';
export const dayOf = (iso) => String(iso ?? '').slice(0, 10);
export const buildTimeText = (iso) =>
  `Verified from the official page at build time on ${dayOf(iso)}; the live check is blocked by the site`;
