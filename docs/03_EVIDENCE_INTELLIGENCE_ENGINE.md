# 03 — Evidence Intelligence Engine (v3)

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
- **Stretch: UK Student route** — `packs/uk-student-visa.json`, only if the AU core is complete by Dec 18. Adding it must require zero engine code changes; that is the proof the engine is generic.

Each pack contains:
- `sources[]`: 3–5 official pages (URL, title, selector/section, owner). AU: Home Affairs subclass 500 page, "Changes to Student visa application rules (500 & 590)" page, Home Affairs fees page, Study Australia update page. Verify URLs live before use.
- `rules[]`: id, title, source ref, extraction hint.
- `conditions[]`: id, rule ref, case-field predicates, explanation template.
- `taskTemplate[]`: tasks generated per new case, with rubric category and required evidence.
- `reviewInstructions`: what a counsellor should check.
- Pack has a version; engine loads it at runtime. No config UI.

## Event states
`DISCOVERED → VALIDATING → PROPOSED → APPROVED | CORRECTED | REJECTED → APPLIED | EXECUTION_FAILED → SUPERSEDED`

## Evidence rules
- Every warning and every affected-case claim links to a task, a source excerpt or a rule version.
- Never store or prompt with passport/bank/identity data (none is collected).
- Demo: the real 2 October 2026 Australian Student visa change (onshore applications and family members). Compare an archived pre-change snapshot of the official page (labelled `ARCHIVED SNAPSHOT`, capture date shown) with the live page. Only if that fails, use a clearly labelled `SIMULATED CHANGE`.
- AU example conditions (to be verified against the official text before coding): `applicationLocation = onshore AND currentVisa != Student`; `familyMembersIncluded = true AND lodgedOn >= 2026-10-02`. Every rule value (dates, fees, conditions) must be taken from the official source and stored with its excerpt; never from memory.
