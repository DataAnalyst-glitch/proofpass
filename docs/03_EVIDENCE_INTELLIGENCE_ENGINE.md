# 03 — Evidence Intelligence Engine (v3)

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo, `docs/ops/GAP_ANALYSIS.md` and `docs/12` are the source of truth for what exists.

Kept from v2: collect → normalise → detect → validate → review → execute → expose → audit. v3 moves it inside Forge and splits engine from pack.

## Engine (generic, no country-specific code)
- **Source registry:** sources come from the active pack.
- **Rule versioning:** every change creates `RuleVersion {ruleId, version, sourceUrl, excerptBefore, excerptAfter, contentHash, effectiveAt?, detectedAt, parserVersion, limitations}`. Versions are append-only.
- **Change detection:** deterministic normalise + hash + diff. AI may summarise only.
- **Impact mapping:** pack conditions evaluated against case fields. Output per case: `{caseKey, conditionId, matchedFields, explanation}`. No AI-decided impact.
- **Validator:** schema, source allowlist, timestamps, affected case exists, duplicate/idempotency key, evidence present.
- **Approval:** bound to `{eventId, ruleVersion, reviewer, timestamp, actionScope}`. Newer version → earlier un-applied approvals `SUPERSEDED`.
- **Executor:** idempotent Jira writes; result recorded (`APPLIED` / `EXECUTION_FAILED` with retry).
- **Decision Receipt + audit:** append-only.

## Country packs
- **Primary: Australia Student visa (subclass 500)** — `packs/au-student-500.json`.
- **UK Student route: Roadmap, not built** (D-041). The engine (`app/src/engine/`) is pack-driven, but the app wiring outside it still assumes one pack, so a second pack is not data-only today (docs/ops/UK_AND_MARKETPLACE_FEASIBILITY.md).

Each pack contains:
- `sources[]`: 3–5 official pages (URL, title, selector/section, owner). AU: Home Affairs subclass 500 page, "Changes to Student visa application rules (500 & 590)" page, Home Affairs fees page, Study Australia update page. Verify URLs live before use.
- `rules[]`: id, title, source ref, extraction hint.
- `conditions[]`: id, rule ref, case-field predicates, explanation template.
- `checklist[]`: evidence items with build-verified quotes (as built). **Roadmap, not built:** `taskTemplate[]` task generation.
- `reviewInstructions`: what a counsellor should check.
- Pack has a version; engine loads it at runtime. No config UI.

## Event states
`DISCOVERED → VALIDATING → PROPOSED → APPROVED | CORRECTED | REJECTED → APPLIED | EXECUTION_FAILED → SUPERSEDED`

## Evidence rules
- Every warning and every affected-case claim links to a task, a source excerpt or a rule version.
- Never store or prompt with passport/bank/identity data (none is collected).
- Demo: the real 2 October 2026 Australian Student visa change (onshore applications and family members). Compare an archived pre-change snapshot of the official page (labelled `ARCHIVED SNAPSHOT`, capture date shown) with the live page. Only if that fails, use a clearly labelled `SIMULATED CHANGE`.
- AU example conditions (to be verified against the official text before coding): `applicationLocation = onshore AND currentVisa != Student`; `familyMembersIncluded = true AND lodgedOn >= 2026-10-02`. Every rule value (dates, fees, conditions) must be taken from the official source and stored with its excerpt; never from memory.

## Implementation notes — Phase 1 Part 1 (2026-12-08, v4.1.0, P360-21…25)
- **Code:** `app/src/engine/` (generic; a test fails on any country-specific string): `text.js` (parser p1-text-v2, D-016), `conditions.js` (explicit operators `eq neq in not_in lt lte gt gte`, groups `all`/`any`, Kleene three-valued logic; undefined/null/"unknown" ⇒ `unknown`, never guessed), `case.js` (case-fact validator, D-014), `pack.js` (pack validator), `evidence.js`, `changes.js`, `impact.js`. Orchestration: `app/src/resolvers/impact-core.js` (dependency-injected), Forge wiring in `resolvers/desk.js`.
- **Pack:** `app/packs/au-500.json` (not `packs/au-student-500.json` as planned above) → generated `app/src/packs/au-500.pack.js` by `tools/build-pack.mjs`. Evidence snapshots + sha256 in `app/packs/evidence/` (captured by `tools/fetch-pack-evidence.mjs`). Rule = `{ruleId, title, sourceId, status: verified|needs_counsellor_confirmation, severity, appliesWhen, checklistImpacts[], reviewInstruction, versions[{versionId, status: archived|live, effectiveFrom, evidence{snapshotId, url, quote, quoteHash, capturedAt, label}}], corroboration[]}`; `reviewNotes[]` for transitional wording.
- **Evidence state** per rule version: `quote_present` (quote found, page fingerprint = pack snapshot) · `source_changed` (quote found, page changed elsewhere) · `quote_missing` · `check_failed` (network/non-200/blocked/empty). Archived versions: build-verified (D-017).
- **ChangeEvent** `{changeId = chg-sha256(pack|rule|from|to)[0:16], ruleId, fromVersion, toVersion, effectiveFrom, detectedAt (first detection kept), lastConfirmedAt, evidenceState, evidence{from,to}, label "ARCHIVED SNAPSHOT vs OFFICIAL SOURCE"}`; emitted only when the live quote is confirmed (`quote_present`/`source_changed`), otherwise listed as `unconfirmed`. Stored in KVS `change:<id>`; RuleVersion records in `rulever:<pack>:<rule>:<version>`.
- **Impact** `{requestKey, changeId, ruleId, matched: true|false|"unknown", matchedConditions[], missingFacts[], needsCounsellorConfirmation, caseFactsStatus: ok|missing|invalid, message}`; case-level = true if any true, else unknown if any unknown, else false. Not persisted (D-014). Wording: "Affected by a rule change - needs counsellor review" / "Cannot tell yet".
- **Not yet built (Part 2+):** evidence checklist + re-verify, ranked Today's Desk, versioned event states (PROPOSED → APPROVED …), approval, receipts, scheduled monitoring.

## Implementation notes — Phase 1 Part 2 (2026-12-08, v4.7.0, P360-17/20/26/27/28/29/15/19)
- **Live check** `app/src/resolvers/live-check.js` (D-019): per-source state `srcstate:<pack>:<source>` (last attempt vs last confirmed, fingerprint change time, checklist quote states), 6 h cooldown, daily `scheduledTrigger`, no retries; failed sources never touch evidence or ChangeEvents. A known change whose live wording disappears keeps its last confirmation and is flagged `lastEvidenceState: quote_missing`.
- **Checklist** `app/src/engine/checklist.js` (generic): pack `checklist[]` items with build-verified quotes; status in `proofpass.case.checklist`; `re_verify` derived (D-022 §3).
- **Legacy facts** `migrateLegacyFacts` (pack-declared maps, D-020). **Explain** `app/src/engine/explain.js` (plain text from pack labels).
- **Desk model** `app/src/domain/desk-model.js` (ranking, chips, metrics, sources panel); **handlers** `app/src/resolvers/desk-core.js` (agent-gated, injected, tested).
