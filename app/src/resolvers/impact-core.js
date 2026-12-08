// Impact check + case facts orchestration (PHASE 1 PREVIEW). No Forge imports: Jira, fetch and
// KVS are injected so this is unit-testable. Forge wiring lives in resolvers/desk.js.
//
// Privacy (D-009 / D-014):
// - Case facts are read from / written to the Jira issue property `proofpass.case` only.
// - Forge storage receives ONLY public pack data: RuleVersion records and ChangeEvents.
// - Impact results (request key x rule) are computed on demand and returned to the caller;
//   they are never persisted and never logged. Logs carry counts and ids only.
import { validateCase, evaluatePackEvidence, detectChanges, mergeChangeEvent, ruleVersionRecords, runImpact, extractSearchableText, sha256Hex, UNKNOWN, MAX_HTML_CHARS } from '../engine/index.js';

export const CASE_PROPERTY = 'proofpass.case';
export const PREVIEW_LABEL = 'PHASE 1 PREVIEW';
export const MAX_CASES = 50;
const KEY = /^([A-Z][A-Z0-9_]{1,9})-[1-9][0-9]{0,8}$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;

export const changeKvsKey = (changeId) => `change:${changeId}`;

// deps.fetchPage(url) -> { status, ok, html, blocked } (throws on network error/timeout)
export const checkSource = async (source, { fetchPage, allowedHost, now }) => {
  const checkedAt = now();
  if (new URL(source.url).host !== allowedHost) return { sourceId: source.sourceId, ok: false, httpStatus: null, blocked: false, text: null, sha256: null, checkedAt, error: 'host not allowlisted' };
  try {
    const page = await fetchPage(source.url);
    if (!page.ok || page.blocked) {
      return { sourceId: source.sourceId, ok: false, httpStatus: page.status ?? null, blocked: Boolean(page.blocked), text: null, sha256: null, checkedAt, error: `HTTP ${page.status} or blocked/challenge page` };
    }
    if (typeof page.html !== 'string' || page.html.length > MAX_HTML_CHARS) {
      return { sourceId: source.sourceId, ok: false, httpStatus: page.status, blocked: false, text: null, sha256: null, checkedAt, error: 'page too large or unreadable' };
    }
    const text = extractSearchableText(page.html);
    if (!text) return { sourceId: source.sourceId, ok: false, httpStatus: page.status, blocked: false, text: null, sha256: null, checkedAt, error: 'empty page' };
    return { sourceId: source.sourceId, ok: true, httpStatus: page.status, blocked: false, text, sha256: sha256Hex(text), checkedAt, error: null };
  } catch (error) {
    return { sourceId: source.sourceId, ok: false, httpStatus: null, blocked: false, text: null, sha256: null, checkedAt, error: error instanceof Error ? error.message.slice(0, 200) : 'fetch failed' };
  }
};

// deps.kvs: { get(key), set(key, value) }
export const persistEngineRecords = async ({ pack, evidenceByRule, changes, kvs }) => {
  for (const { key, record } of ruleVersionRecords({ pack, evidenceByRule })) await kvs.set(key, record);
  const stored = [];
  for (const change of changes) {
    const merged = mergeChangeEvent(await kvs.get(changeKvsKey(change.changeId)), change);
    await kvs.set(changeKvsKey(change.changeId), merged);
    stored.push(merged);
  }
  return stored;
};

// Search result -> case records. Only the key and the property are used (summary is never returned).
export const toCaseRecords = (searchResponse) =>
  (Array.isArray(searchResponse?.issues) ? searchResponse.issues : [])
    .filter((i) => KEY.test(String(i?.key ?? '')))
    .slice(0, MAX_CASES)
    .map((i) => ({ requestKey: i.key, facts: i?.properties?.[CASE_PROPERTY] ?? null }));

const describeCondition = (c) => `${c.fact} ${c.op} ${Array.isArray(c.value) ? c.value.join('|') : String(c.value)}`;

// Flatten for the preview table: one row per (case, matched/unknown change); one row for a case with none.
export const toPreviewRows = ({ pack, impact, changes }) => {
  const rules = new Map(pack.rules.map((r) => [r.ruleId, r]));
  const byId = new Map(changes.map((c) => [c.changeId, c]));
  return impact.flatMap((c) => {
    const hits = c.results.filter((r) => r.matched !== false);
    if (hits.length === 0) return [{ requestKey: c.requestKey, caseMatched: c.matched, matched: false, why: 'No rule change matched on the recorded facts', missingFacts: [], ruleId: null, ruleTitle: null, evidence: null, needsCounsellorConfirmation: false, caseFactsStatus: c.results[0]?.caseFactsStatus ?? 'ok' }];
    return hits.map((r) => {
      const ch = byId.get(r.changeId);
      return {
        requestKey: c.requestKey,
        caseMatched: c.matched,
        matched: r.matched,
        why: r.caseFactsStatus === 'invalid' ? r.message : r.matchedConditions.map(describeCondition).join(' AND ') || r.message,
        missingFacts: r.missingFacts,
        ruleId: r.ruleId,
        ruleTitle: rules.get(r.ruleId)?.title ?? r.ruleId,
        needsCounsellorConfirmation: r.needsCounsellorConfirmation,
        caseFactsStatus: r.caseFactsStatus,
        message: r.message,
        evidence: ch ? { liveUrl: ch.evidence.to.url, liveLabel: ch.evidence.to.label, liveQuote: ch.evidence.to.quote, archivedUrl: ch.evidence.from.url, archivedLabel: ch.evidence.from.label, archivedAt: ch.evidence.from.archivedAt, effectiveFrom: ch.effectiveFrom } : null,
      };
    });
  });
};

// deps: { pack, projectKey, fetchPage, allowedHost, kvs, searchCases(projectKey) -> searchResponse, now, log }
export const runImpactCheck = async (deps) => {
  const { pack, projectKey, fetchPage, allowedHost, kvs, searchCases, now, log = () => {} } = deps;
  if (!PROJECT_KEY.test(projectKey ?? '')) return { error: 'Open Today\'s Desk from a service project' };
  const checks = {};
  for (const source of pack.sources) checks[source.sourceId] = await checkSource(source, { fetchPage, allowedHost, now });
  const evidenceByRule = evaluatePackEvidence(pack, checks);
  const detectedAt = now();
  const { changes, unconfirmed } = detectChanges({ pack, evidenceByRule, detectedAt });
  const storedChanges = await persistEngineRecords({ pack, evidenceByRule, changes, kvs });
  const cases = toCaseRecords(await searchCases(projectKey));
  const impact = runImpact({ pack, changes: storedChanges, cases });
  const counts = { cases: impact.length, matched: impact.filter((c) => c.matched === true).length, unknown: impact.filter((c) => c.matched === UNKNOWN).length };
  log(`runImpactCheck pack=${pack.packId} changes=${storedChanges.length} unconfirmed=${unconfirmed.length} cases=${counts.cases} matched=${counts.matched} unknown=${counts.unknown}`);
  return {
    label: PREVIEW_LABEL,
    packId: pack.packId,
    packVersion: pack.packVersion,
    checkedAt: detectedAt,
    sources: Object.values(checks).map(({ text, ...rest }) => ({ ...rest, sha256: rest.sha256 ? rest.sha256.slice(0, 12) : null })),
    evidence: Object.entries(evidenceByRule).flatMap(([ruleId, states]) => states.map((s) => ({ ruleId, versionId: s.versionId, state: s.state, basis: s.basis }))),
    changes: storedChanges.map((c) => ({ changeId: c.changeId, ruleId: c.ruleId, fromVersion: c.fromVersion, toVersion: c.toVersion, effectiveFrom: c.effectiveFrom, detectedAt: c.detectedAt, evidenceState: c.evidenceState, label: c.label })),
    unconfirmed,
    counts,
    cases: impact.map((c) => ({ requestKey: c.requestKey, matched: c.matched, results: c.results.map(({ requestKey, ...r }) => r) })),
    rows: toPreviewRows({ pack, impact, changes: storedChanges }),
  };
};

// Explicit counsellor action only. deps: { pack, projectKey, putProperty(key, value) -> {ok, status} }
export const saveCaseFacts = async ({ pack, projectKey, requestKey, facts, putProperty }) => {
  const m = KEY.exec(String(requestKey ?? ''));
  if (!m) return { error: 'Invalid request key' };
  if (m[1] !== projectKey) return { error: 'Request is not in this project' };
  const v = validateCase(facts, { packId: pack.packId, caseSchema: pack.caseSchema });
  if (!v.ok) return { error: 'Invalid case facts', errors: v.errors };
  const res = await putProperty(requestKey, v.value);
  if (!res.ok) return { error: `Jira refused the update (HTTP ${res.status})` };
  return { saved: true, requestKey, facts: v.value };
};
