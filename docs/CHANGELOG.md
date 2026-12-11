# ProofPass changelog (release labels; Forge's own deploy counter is separate)

## Docs only, 2026-12-11 (P360-64, D-054)
- Recorded a known display residual: a case with no case facts can make the reviewed counter read as fully reviewed. Not fixed (freeze). Judge guide, owner check, testing box and video filming rules updated.

## 2.8.1 — 2026-12-11 (P360-63, D-053)
- Fixed: with no cases the Desk no longer reads "5 of 5" rule changes reviewed; it reads "0 of 5" and "no cases yet, so none reviewed".
- Fixed: the Setup welcome form shows "Today's Desk" once.
- Unchanged: manifest, scopes, modules, packs, agent and MCP text.

## 2.9.1 — 2026-12-11 (P360-65, D-055)
- Visual polish only (UI Kit tokens): cards, business-name header after Setup, larger metric numbers, one primary button per card, one SAMPLE DATA lozenge look, calmer student panel. No sentence, rule, agent or MCP change.

## 2.10.0 — 2026-12-12 (P360-74, D-056)
- New (owner-approved exception to the freeze): Universities. A counsellor records which Group of Eight universities a student is considering or has applied to; the case window shows them next to a rule-change flag with an "Open official page" link per university. Links only: no fetch of university sites, no scores or rankings.
- Pack data: the eight members with their official admissions pages (checked 2026-12-12, see docs/ops/UNIVERSITIES_SOURCES.md). Case property: optional `universities` (enum ids and `considering`/`applied`). Cases without it are unchanged.
- Unchanged: manifest, scopes, egress, agent prompt and actions, MCP tool. Tests: 375.
- Production deploy 2026-12-12 (app version 2.12.0): minor deploy, no new permission or consent, both installs Up-to-date. Tests: 375 (seed-demo no longer names the demo site).

## 2.11.0 — 2026-12-12 (D-057)
- Rovo: `explain-case-impact` and `get-affected-cases` now include the universities the counsellor recorded (name, status, official admissions link), omitted when empty. Agent prompt rule 15: list as recorded, never order, compare or predict. `get-case-snapshot` unchanged. Production deploy (app version 2.13.0): no new scope, egress or consent. Tests: 381.
- 2.11.1 (app version 2.14.0): fixed the universities field in the Rovo actions. It was named `name`, which the privacy guard blocks, so both actions returned a guard error. Now `university`. Regression test uses the real handlers. Tests: 382.

## 2.12.0 — 2026-12-12 (D-058)
- Rovo: two confirm-first write actions (prepare a draft marker; create a follow-up task). Both ask the counsellor first, never publish, never decide, never change case facts. 6 read-only + 2 write actions, same scopes, same egress, one MCP tool. Desk: a line in the Student update tab when a draft was prepared by the agent. seed-demo `--reset-review --only <KEY>`. Production deploy (app version 2.15.0), tests 389.
