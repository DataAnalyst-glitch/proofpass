# Judge guide — 60-second test path (DRAFT skeleton)

**ProofPass: every student's case, every rule change, one desk.** Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved.

**Site:** https://one-atlas-zugj.atlassian.net (Forge demo site, SAMPLE DATA only; expires 2027-03-07). Judge accounts and access: TBD (inviting judges to a demo site is NOT VERIFIED).

1. **(10 s) Today's Desk:** Jira → JSM project **ProofPass Advisory (ADV)** → sidebar **Today's Desk**. You see the SAMPLE requests ADV-1/ADV-2.
2. **(15 s) Official sources:** click **Check official sources**. Two Home Affairs pages are listed with HTTP status, content fingerprint and check time. Click again and the result shows "same as previous: yes".
3. **(10 s) Dossier:** click **Write Confluence dossier**, then open the PPDOS page (SAMPLE DATA label, sources table).
4. **(15 s) Rovo:** top bar **Chat** → change agent → **ProofPass Copilot** (use a new chat per question).
   - "Which official sources do you track for the Australian Student visa 500, and are they up to date?" The answer is cited and shows freshness.
   - "Draft a student update for ADV-1 about the latest official source check." The reply is labelled "Draft — needs counsellor approval".
5. **(10 s) Student view:** portal https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14/ADV-2 as Test Student Two shows the ProofPass panel; ADV-1 returns No Access.

**What to notice:** code decides and AI explains; GET-only agent actions; no personal data in the agent's answers; every item is labelled.
**Phase 1 placeholders:** ranked cases, change detection, approval → tasks, decision receipt.

## Official sources: what is verified and how
Official pages verified at build time on 2026-12-08 (identical content hash re-checked 2026-12-09). The site currently blocks the app's live check for S1 (HTTP 403), so ProofPass shows the last confirmed result and says so; S2 is live-verified. ProofPass never claims a live check that did not happen. After 7 days without a successful live check a source reads "needs a new live check".
