# ProofPass changelog (release labels; Forge's own deploy counter is separate)

## 2.16.0 (production) — 2026-12-14
- First-run guidance only. Setup: a welcome header with the three first steps, "Example:" hints, and a warning when no other Jira project exists for follow-up tasks.
- Desk: a Getting started card (hidden after the first decision), a "Step 2: click Check sources now" message until a rule change is read, "Not checked yet" instead of "0 of 0", an automatic refresh after Load sample cases, a message in the case window when a case has no case facts, the student-view hint, and a friendly message when the optional Confluence page cannot be written.
- Rovo note: if Rovo is not on your plan, the demo video shows the agent.
- Production deploy 2026-12-14 ~17:30 UTC (app version 2.16.0): minor deploy, no new permission or consent, all installs Up-to-date.
- Unchanged: manifest, scopes, egress, engine, receipts, agent actions, storage. 396 tests pass, 0 fail (7 new, `src/domain/__tests__/first-run.test.js`).

## 2.15.0 (production) — 2026-12-12 (D-058)
- **Production release 2.15.0** (Forge app version; the changelog labels below are release labels, Forge's deploy counter is separate). Minor deploy: no new permission or consent, same scopes, same single egress host (`immi.homeaffairs.gov.au`).
- Rovo agent ProofPass Copilot: **6 read-only (`GET`) + 2 confirm-first (`CREATE`) actions**. The two writes prepare a draft marker (never published) and create one follow-up task; both ask the counsellor first and never record a decision. Plus 1 `rovo:mcp` tool and a daily scheduled trigger.
- Universities (Group of Eight, official admissions links only) shown beside rule-change flags and in the agent's answers.
- No personal data in Forge storage or logs (D-009). **389 tests pass, 0 fail** (`cd app && npm test`).

## Docs only, 2026-12-11 (build task 64, D-054)
- Recorded a display note (D-054): a case with no case facts cannot be matched, so add its facts to see real flags. Judge guide, owner check, testing box and video filming rules updated.

## 2.8.1 — 2026-12-11 (build task 63, D-053)
- Fixed: with no cases the Desk no longer reads "5 of 5" rule changes reviewed; it reads "0 of 5" and "no cases yet, so none reviewed".
- Fixed: the Setup welcome form shows "Today's Desk" once.
- Unchanged: manifest, scopes, modules, packs, agent and MCP text.

## 2.9.1 — 2026-12-11 (build task 65, D-055)
- Visual polish only (UI Kit tokens): cards, business-name header after Setup, larger metric numbers, one primary button per card, one SAMPLE DATA lozenge look, calmer student panel. No sentence, rule, agent or MCP change.

## 2.10.0 — 2026-12-12 (build task 74, D-056)
- New (owner-approved exception to the freeze): Universities. A counsellor records which Group of Eight universities a student is considering or has applied to; the case window shows them next to a rule-change flag with an "Open official page" link per university. Links only: no fetch of university sites, no scores or rankings.
- Pack data: the eight members with their official admissions pages (checked 2026-12-12, see docs/ops/UNIVERSITIES_SOURCES.md). Case property: optional `universities` (enum ids and `considering`/`applied`). Cases without it are unchanged.
- Unchanged: manifest, scopes, egress, agent prompt and actions, MCP tool. Tests: 375.
- Production deploy 2026-12-12 (app version 2.12.0): minor deploy, no new permission or consent, both installs Up-to-date. Tests: 375 (seed-demo no longer names the demo site).

## 2.11.0 — 2026-12-12 (D-057)
- Rovo: `explain-case-impact` and `get-affected-cases` now include the universities the counsellor recorded (name, status, official admissions link), omitted when empty. Agent prompt rule 15: list as recorded, never order, compare or predict. `get-case-snapshot` unchanged. Production deploy (app version 2.13.0): no new scope, egress or consent. Tests: 381.
- 2.11.1 (app version 2.14.0): fixed the universities field in the Rovo actions. It was named `name`, which the privacy guard blocks, so both actions returned a guard error. Now `university`. Regression test uses the real handlers. Tests: 382.

## 2.12.0 — 2026-12-12 (D-058)
- Rovo: two confirm-first write actions (prepare a draft marker; create a follow-up task). Both ask the counsellor first, never publish, never decide, never change case facts. 6 read-only + 2 write actions, same scopes, same egress, one MCP tool. Desk: a line in the Student update tab when a draft was prepared by the agent. seed-demo `--reset-review --only <KEY>`. Production deploy (app version 2.15.0), tests 389.
