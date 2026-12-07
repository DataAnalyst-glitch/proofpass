# ProofPass — Final Locked Build Pack (v3.1)

**Full name:** ProofPass — Study Abroad Counsellor Desk
**Positioning:** The Evidence-Driven Advisory Desk for Global Student Mobility.
**One-line pitch (first 5 s of video):** "ProofPass helps study-abroad counsellors catch visa rule changes and prove every decision."
**Tagline:** Every student case. Every rule change. Every decision — backed by evidence.
**Product promise (kept from v1/v2):** From First Dream to First Flight.

ProofPass is a Forge app for study-abroad counsellors and consultancies, built on Jira Service Management (JSM), Jira, Confluence and Rovo. Counsellors run every student case from a daily work queue (**Today's Desk**). When an official student-visa rule source changes (initial pack: Australia Student visa subclass 500), **Journey Pulse** detects it, shows which cases may be affected and why, and nothing reaches Jira or the student until a counsellor confirms it. Students follow their own case, evidence and approved next steps in the JSM customer portal, with no Jira licence.

v3 replaces the v2 student-only web app (Next.js/Fastify/PostgreSQL) with a Forge-native, counsellor-first product. v2's Evidence Intelligence, Human Approval, Jira workflow and Student Transparency principles are kept unchanged; see `docs/15_LOCKED_CHANGELOG.md`.

## Read first
1. `CLAUDE.md`
2. `docs/01_PRODUCT_LOCK.md` (scope, build / do-not-build)
3. `docs/02_REQUIREMENTS_AND_ACCEPTANCE.md`
4. `docs/03_EVIDENCE_INTELLIGENCE_ENGINE.md`
5. `docs/04_ARCHITECTURE.md`
6. `docs/05_DATA_AND_PRIVACY.md`
7. `docs/06_JIRA_OPERATING_MODEL.md`
8. `docs/07_ROVO_AND_ATLASSIAN.md`
9. `docs/08_PHASED_BUILD_PLAN.md` (Phase 0 kill criteria)
10. `docs/09_TEST_SECURITY_QUALITY_GATES.md`
11. `docs/10_DEMO_AND_SUBMISSION.md`
12. `docs/11_CLAUDE_CODE_RUNBOOK.md`
13. `docs/12_RISKS_AND_DECISIONS.md` (decisions D-003 … D-006)
14. `docs/16_AGENTS_AND_SKILLS.md`
15. `docs/17_PREFLIGHT.md` — complete before any code

## Non-negotiable product boundaries
- No admission, visa, scholarship, employment or immigration outcome guarantees, and no success/probability scores.
- No autonomous admission or visa decisions. ProofPass organises evidence; counsellors decide.
- AI findings are proposals. Deterministic validation and counsellor approval precede any consequential Jira write or student-visible update.
- No document upload in this build. Documents are tracked as counsellor-verified checklist status only; no passport, bank or identity data is stored anywhere in the app, Jira, Confluence, logs or prompts.
- A rule-change event must preserve source URL, retrieval time, effective/published date when available, before/after evidence, and limitations.
- Demo data is labelled `SAMPLE DATA`. Archived real source snapshots are labelled `ARCHIVED SNAPSHOT` with their capture date.

## Build philosophy
One complete, credible golden flow beats breadth. A feature is complete only when it works in a real Atlassian Cloud site, has passing tests and evidence, and its Jira issue has moved through the agreed workflow.
