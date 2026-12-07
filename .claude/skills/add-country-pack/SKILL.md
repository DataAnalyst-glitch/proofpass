---
name: add-country-pack
description: Add or update a ProofPass country pack (packs/<code>-<visa>.json) from official sources with zero engine code changes. Use when creating the AU primary pack or the UK stretch pack.
---
# Add a country pack

1. List 3–5 official source pages (docs/13). Confirm each URL loads; record title and retrieved-at time.
2. For each page, capture the relevant section excerpt and a content hash.
3. Write `rules[]`: id, title, sourceRef, excerpt, effectiveAt (if stated), status (`verified` / `unverified`).
4. Write `conditions[]`: id, ruleRef, predicates over case fields only (fields defined in docs/02 Epic A), explanation template.
5. Write `taskTemplate[]`: tasks with rubric category and required evidence (checklist status only, no documents).
6. Write `reviewInstructions` for counsellors.
7. Add tests: schema valid; every condition references an existing rule and existing case fields; sample cases match/not-match as expected.
8. Run the full test suite. `git diff --stat` must show changes only under `packs/` and pack tests. If engine files changed, revert and report.
9. Finish with the phase-report format.
