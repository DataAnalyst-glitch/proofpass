# Judge guide — test path (DRAFT, updated 2026-12-10)

**ProofPass: every student's case, every rule change, one desk.** Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved.

**Status of access (honest):** the app is deployed to the Forge *development* environment only. A production install link does **not** exist yet (planned, docs/ops/PRODUCTION_PLAN.md). Judge accounts for the demo site https://one-atlas-zugj.atlassian.net (Forge demo site, SAMPLE DATA only; expires 2027-03-07) are **not set up and not verified**. Final text below is written for the installed app and will be finished when the link exists.

## Prerequisites on a fresh site (not configurable)
1. Jira + Jira Service Management + Confluence; Rovo (Standard or higher) for the agent. Install as a site admin.
2. A **Jira Service Management project with the key `ADV`** (any template) with a few requests.
3. A **Jira project with the key `PPW`** (follow-up tasks are created there when a counsellor confirms a rule change).
4. Optional for the MCP tool: a site admin enables "Expose tools to MCP-compatible apps" for ProofPass (Admin → Connected apps → Tools).
If `ADV` is missing, Today's Desk shows "ProofPass needs the demo project ADV" with these steps, and the Rovo agent answers that the demo project is not found. If `PPW` is missing, the Desk warns and a Confirm is refused with a clear message (nothing is recorded). The demo site already has both projects and SAMPLE requests ADV-1 … ADV-10.

## 60-second test path (demo site)
1. **Today's Desk:** JSM project ADV → sidebar **Today's Desk** (Queues → Apps). The **Start here** card points to the most urgent case; three metrics sit under it.
2. **Official sources:** the sources panel lists two Home Affairs pages with the last confirmed result and the latest live check. Click **Check sources now** once (a source may show "Live check blocked by the site (HTTP 403)": ProofPass then shows the last confirmed result and says so).
3. **Review a case:** open **Review ADV-2** → *Rule changes* → official wording (collapsed) → Confirm. This creates a follow-up task PPW-n and a signed Decision Receipt (internal note, not visible to the student).
4. **Student update:** *Student update* tab → draft ("Draft — needs counsellor approval") → **Approve and publish to student** → confirm.
5. **Student view:** portal https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14/ADV-2 as the request's reporter shows "Updates from your counsellor"; another student's request returns No Access.
6. **Rovo:** Ask Rovo → agent **ProofPass Copilot** (new chat per question), e.g. "Who is affected by the 2 October 2026 Student visa rule change?"
7. **Confluence:** **Update Confluence page** writes the source dossier (space PPDOS).

**What to notice:** code decides and AI explains; the agent's actions are read-only; no personal data in the agent's answers; every item is labelled SAMPLE DATA.

## Official sources: what is verified and how
Which rules are verified how (D-042, docs/ops/R1_BUILD_TIME_FALLBACK.md):
- **Live-verified through the changes page (S2): none of the five rules.** S2 is read live (HTTP 200) and shown as a live confirmation, but it has topic-level text only, not the wording of the rules.
- **All five rules (R1 to R5) quote the student-500 page (S1).** Verified from the official page at build time on 2026-12-08; quotes and hashes are unchanged. While the site blocks the app's live check for S1 (HTTP 403) and an installation has never read it live, ProofPass uses that capture and says so everywhere: "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site" (Desk source row, case window, decision receipt, agent/MCP output, student draft). It never calls this "live" or "last confirmed". If the page can be read live on a site, the live confirmation replaces it automatically.
- On the demo site S1 also has an earlier confirmed read (2026-12-08), shown as "last confirmed", with the latest attempt (HTTP 403) shown next to it. After 7 days without a successful live check a source reads "needs a new live check".

## Not built (Roadmap)
Readiness percentage rubric, journey task generation, overdue warnings, portal header, Rovo write actions, UK pack, Marketplace listing, student notification e-mails. See README.
