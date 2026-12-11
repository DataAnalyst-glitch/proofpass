# ProofPass: every student's case, every rule change, one desk.

Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved.

*ProofPass — Final Locked Build Pack (v3.1)*

**Full name:** ProofPass — Study Abroad Counsellor Desk
**Positioning:** The Evidence-Driven Advisory Desk for Global Student Mobility.
**One-line pitch (first 5 s of video):** "ProofPass helps study-abroad counsellors catch visa rule changes and prove every decision."
**Tagline:** ProofPass: every student's case, every rule change, one desk. (replaces the earlier evidence tagline, D-034)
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


## How the engine works (short)
*Code decides, AI explains.*
1. **Pack = data.** `app/packs/au-500.json` holds official sources, verbatim quotes (archived and live), rule conditions, the case-fact schema and the evidence checklist. `tools/build-pack.mjs` fails the build if any quote is not found word-for-word in the stored official snapshot (21/21 verified).
2. **Live check (D-019).** Once a day (and on an agent's "Check now", at most every 6 h per source) ProofPass reads the official pages with an honest User-Agent, once, no retries. A rule change is confirmed only when the new official wording is on the live page. If the site blocks the check, the last confirmed result is kept and labelled.
3. **Impact.** Each case's facts (a Jira issue property; enums only, no personal data) are matched against each confirmed rule change with explicit conditions and three-valued logic: *needs counsellor review*, *not matched*, or *cannot tell yet* when a fact is missing (never guessed).
4. **Checklist.** Counsellors set a status per evidence item (no files stored). A verified item turns *Re-verify* when its official source changes after the verified date.
5. **Today's Desk** ranks cases deterministically (affected by an unreviewed change → items to re-verify → soonest intake → missing facts) and shows why. The Rovo agent explains these same results with citations; it never decides.
6. **Review → Receipt.** A counsellor confirms, corrects or rejects each flagged rule change. Every decision is a signed Decision Receipt plus an internal note that the student cannot see. Confirm also creates one follow-up task.
7. **Student view (human-approved).** From the confirmed receipts, checklist statuses and official sources, ProofPass builds a deterministic draft in plain English or Simple English, using pack templates. Drafts use no outcome words and always end with "This is an update from your counsellor, not a visa decision." Nothing reaches the student until a counsellor chooses **Approve & publish** and confirms. The student then sees the update in the customer portal panel "Updates from your counsellor", with clickable official sources. An optional Telugu version comes from the ProofPass Copilot (Rovo), is reviewed and pasted by the counsellor, and is shown as "AI-assisted translation — reviewed by counsellor". Only the request's reporter and participants can see it, and only signed updates are shown.


## Status and Roadmap (honest list, D-041)
**Built and live-verified on the demo site:** Today's Desk, AU-500 pack with build-verified quotes, live official-source check (the site may block a check, HTTP 403; a blocked source is shown as such and a successful read as confirmed), impact matching, evidence checklist, Confirm / Correct / Reject with signed Decision Receipts and one idempotent follow-up task, student updates (draft, Approve & publish, portal panel), Rovo agent "ProofPass Copilot" with six read-only actions, MCP tool `get-official-sources`, Confluence dossier button.

**Roadmap (promised in the early pack, not built):** readiness percentage rubric; journey task generation from a pack template; overdue-task warnings; portal header/subheader; Rovo write actions; intake request type; automatic dossier update after approval; UK pack (UK Student/Graduate route, roadmap; a second country needs one pack plus the agent source-list change, docs/ops/ADD_A_COUNTRY.md); USA pack (roadmap); Marketplace listing; notification e-mails and unpublish for student updates.

**Install prerequisites:** a Jira Service Management project for cases and a Jira project for follow-up tasks. By default ProofPass expects the keys `ADV` and `PPW`. A Jira admin can save the consultancy name and any other two project keys in **ProofPass Setup** inside Today's Desk (no code change; D-049). Without the projects the Desk shows a setup message and the Rovo agent says the case project is not found. Counsellors can also record a manual check of an official page ("Record my check", D-050); it is shown as a manual check, never as a live check. See `docs/submission/JUDGE_GUIDE_DRAFT.md`. A production install link does not exist yet (the app is deployed to the development environment only).
