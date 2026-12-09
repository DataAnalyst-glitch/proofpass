# 13 — Official source policy

## Preferred source hierarchy
Use primary government and institution sources first. Examples to verify for each claim:
- Primary pack (v3.1): Australia — Department of Home Affairs (immi.homeaffairs.gov.au) Student visa subclass 500 pages, and Study Australia (studyaustralia.gov.au) official updates.
- UK — GOV.UK Student route pages: **Roadmap, not built** (D-041). No UK source is fetched by the app.
- USA/Canada are out of scope.

## Source record
Store source owner, title, canonical URL, jurisdiction, scope/programme applicability, retrieved-at time, published/effective date when available, content hash, parser version, verification status, and known limitations.

## Content rules
- Never generalise work rights, visa funds, English requirements, application deadlines or eligibility across all students.
- Distinguish official fact, institution-specific rule, ProofPass estimate, and AI-generated explanation.
- If sources conflict, show conflict and route to human review; do not silently choose one.
- If a source cannot be fetched or parsed, mark it stale/unavailable and show last successful check.
- Store excerpts only as needed and respect source terms; link to official page.
- Demo source changes: prefer real archived snapshot vs live (`ARCHIVED SNAPSHOT`, capture date). Invented changes must be labelled `SIMULATED CHANGE`.
