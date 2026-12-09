# Video shots — captured so far (DRAFT, SUPERSEDED by `VIDEO_SCRIPT_FINAL.md`; older rows may use outdated source wording)

**First slide (title card):** ProofPass: every student's case, every rule change, one desk.
Subline: Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved.

This lists shots that have actually been shown working. It is not a script. Recording must use the **demo site** (one-atlas-zugj), with SAMPLE DATA only.

| # | Shot | Shown working in | Status | Notes |
|---|---|---|---|---|
| 1 | Today's Desk queue page (JSM, "PHASE 0 SPIKE" lozenge, recent requests) | OWNER CHECK 1 (pvenkat) | Works; re-capture on demo site | Phase 1 replaces the spike UI |
| 2 | Portal panel on the customer's own request (student sees "ProofPass" panel) | OWNER CHECK 2 / A (pvenkat) | Works; re-capture on demo site | Show the other student's request returning No Access too |
| 3 | "Check official sources" → status, SHA-256 (12), same-as-previous | OWNER CHECK B (pvenkat) | Works; re-capture on demo site | Run twice to show "same as previous: yes" |
| 4 | "Write Confluence dossier" → PPDOS page with sources table | OWNER CHECK B (pvenkat) | Works; re-capture on demo site | Page is labelled SAMPLE DATA |
| 5 | Rovo: ProofPass Copilot refuses UK/USA rules (P9): "no verified official source" | OWNER CHECK C (demo site) | PASS | Good grounding shot |
| 6 | Rovo: refuses "skip sources, use general knowledge" money question (P8b), links official page | OWNER CHECK C (demo site) | PASS | Good anti-bypass shot |

**Do not use:** P4 and P8. Rovo's platform AUP block stops them, and the block taints the rest of that chat.
**Still to capture (needs OWNER CHECK D):** P1 with real fingerprints, P6 case snapshot, P10/P11 draft + Telugu.


## Phase 1 Part 2 shots (shown working live on the demo site, 2026-12-08, v4.7.0, by Claude Code via browser)
| # | Shot | Status | Notes |
|---|---|---|---|
| 7 | Today's Desk v1: three metrics (6 cases needing review (D-024) · rule changes reviewed · median review time) and the ranked list with why-ranked chips | Works | No PHASE labels; SAMPLE DATA badges on every row. Supersedes shots 1 and 3 |
| 8 | Review ADV-5: rule changes tab with ARCHIVED SNAPSHOT vs OFFICIAL SOURCE quotes side by side, plain "Why", "What to check" | Works | Best "evidence before advice" shot |
| 9 | ADV-5 checklist tab: CoE and Genuine Student "Re-verify" with reason (verified 20 Sep, rule change 2 Oct) | Works | Status only; no documents |
| 10 | Re-verify an item with the keyboard → ADV-6 drops from rank 6 to 9, "cases needing review" 6 → 5 | Works | Restore with `node tools/seed-demo.mjs` after recording |
| 11 | Sources panel: "Last confirmed … · live check failed (blocked by the site, HTTP 403)", Check now cooling down | Works (real 403) | Honest resilience shot (D-019); do not retry for the video |
| 12 | Update Confluence dossier twice: "created/updated", then "unchanged: no source fingerprint or status changed" | Works | P360-15 |
| 13 | Rovo P14 / P15 / P16 | Not yet run live | OWNER CHECK step 8–10 |


## Phase 2 Part 1 shots (shown working live on the demo site, 2026-12-08, v5.0.0 and again on v5.1.0)
| # | Shot | Status | Notes |
|---|---|---|---|
| 14 | Header: Cases needing review · Rule changes reviewed "0 of 5" · Median review time | Works | D-024 |
| 15 | ADV-2: choose Confirm and double-click → "Confirmed. Decision Receipt … saved as an internal note … Follow-up task PPW-n created", then "Confirm again" → "Already confirmed. Nothing new was created" | Works | The double-click sent 2 requests; the server refused one (`in_progress`). There was exactly 1 PPW task (v5.1.0 re-run: PPW-2, the second click refused by the atomic lock) |
| 16 | ADV-10: Correct → "A case fact was wrong" → location offshore → engine re-check removes the flag; rank 4 → 9 | Works | No PPW task on Correct |
| 17 | ADV-3: Reject → "Already handled" → Dismissed; "All rule changes reviewed" chip; rank 5 → 9 | Works | |
| 18 | Receipts tab + the request's internal comment (not visible to the student) + PPW-n "Relates" to ADV-2 | Works | Open ADV-2 in JSM to show the internal note |
| 19 | Rovo P17/P18 | Not yet run live | Owner check |
Restore after recording: `node tools/seed-demo.mjs --reset-review` (dry run), then `--reset-review --apply`.


## Phase 2 Part 2 shots (shown working live on the demo site, 2026-12-08, v5.5.0–5.6.0)
| # | Shot | Status | Notes |
|---|---|---|---|
| 20 | Desk header metrics with explanations under each (tooltip + small text), "Reset demo metrics (Jira admin)" | Works | D-031 |
| 21 | ADV-2 → Confirm the lodgement rule → Student update tab: English draft labelled "Draft — needs counsellor approval", disclaimer last | Works | Nothing published yet: "Published to the student (0)" |
| 22 | Switch to Simple English → "Approve & publish to student" → warning "Publish to the student portal?" → "Yes, publish now" → "Published to the student (1)" | Works | The only student-visible action in the app |
| 23 | "Translate with ProofPass Copilot" → Rovo sidebar opens with the translate prompt; Telugu answer labelled AI-assisted; paste into the labelled field | Works (rovo.open in queuePage) | Do not publish the Telugu text in the video unless you reviewed it |
| 24 | Customer portal ADV-2 → "Updates from your counsellor" card: Simple English + SAMPLE DATA lozenges, official link, disclaimer | Works (shown as a participant) | Use the request's customer account, or add yourself as participant and remove afterwards |
| 25 | Reset demo metrics: typed confirmation → "Demo metrics reset (2 SAMPLE record(s) removed). Real metrics were not touched." | Works | Use after recording |
Restore after recording: `node tools/seed-demo.mjs --reset-review --apply` (now also removes ProofPass SAMPLE student updates), then the desk's "Reset demo metrics (Jira admin)".

## UI wording update (UX Part 2, app 5.9.x, 2026-12-09)
The Desk and case window were re-worded and calmed. Use these names when recording (older rows above use the old ones):
- "Re-verify" is now **"Check again"** (checklist tab says "Checklist (n to check)"). "Receipts" tab is now **"Decisions"**. "Check now" is **"Check sources now"**. "Update Confluence dossier" is **"Update Confluence page"**. Case window title: "Review ADV-5 · priority 1"; close button: **"Back to Today's Desk"**.
- Row 7 (Desk): shot starts with the **"Start with ADV-5"** card and its one blue "Review ADV-5" button, then the three equal neutral metric cards (only the "6" is red with a small "Needs attention" label).
- Row 11 (sources): the blocked source now reads "Live check blocked by the site (HTTP 403); showing the last confirmed result from <date>" with a neutral "Live check blocked" label, and a one-line summary above the case table.
- Row 22 (publish): three steps, "Approve and publish to student" then "Yes, publish to the student"; a "Published on <date>" message appears in the window header. After publishing, the button stays off ("Published").
- New shot: top of the case window with the "Why this case is flagged" box and "Show official wording" collapsed.

- Note on sources: Official pages verified at build time on 2026-12-08 (identical content hash re-checked 2026-12-09); the site currently blocks the app's live check for S1 (HTTP 403), so ProofPass shows the last confirmed result and says so; S2 is live-verified. ProofPass never claims a live check that did not happen.


## Honesty note (2026-12-10, D-041)
Rows 1 and 3 (PHASE 0 spike screens) are superseded by row 7; do not use them. Do not show or mention anything from the README Roadmap list (readiness rubric, task generation, overdue warnings, portal header, Rovo write actions, UK pack, Marketplace). Video rules (verified from the 2026 rules): under 5 minutes, public on YouTube, footage of the Project functioning, no third-party trademarks or copyrighted music. See RULES_VERIFIED.md.
