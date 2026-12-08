# Video shots — captured so far (DRAFT)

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
| 7 | Today's Desk v1: three metrics (6 cases at risk · 5 rule changes awaiting review · 5 items to re-verify) and the ranked list with why-ranked chips | Works | No PHASE labels; SAMPLE DATA badges on every row. Supersedes shots 1 and 3 |
| 8 | Review ADV-5: rule changes tab with ARCHIVED SNAPSHOT vs OFFICIAL SOURCE quotes side by side, plain "Why", "What to check" | Works | Best "evidence before advice" shot |
| 9 | ADV-5 checklist tab: CoE and Genuine Student "Re-verify" with reason (verified 20 Sep, rule change 2 Oct) | Works | Status only; no documents |
| 10 | Re-verify an item with the keyboard → ADV-6 drops from rank 6 to 9, "cases at risk" 6 → 5 | Works | Restore with `node tools/seed-demo.mjs` after recording |
| 11 | Sources panel: "Last confirmed … · live check failed (blocked by the site, HTTP 403)", Check now cooling down | Works (real 403) | Honest resilience shot (D-019); do not retry for the video |
| 12 | Update Confluence dossier twice: "created/updated", then "unchanged: no source fingerprint or status changed" | Works | P360-15 |
| 13 | Rovo P14 / P15 / P16 | Not yet run live | OWNER CHECK step 8–10 |
