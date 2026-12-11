# OWNER CHECK QUICK (15 minutes, production install on the demo site)

Site: https://one-atlas-zugj.atlassian.net (production 2.x is the only install). Use only the SAMPLE DATA requests. Never run anything against pvenkat. Write PASS/FAIL in the table at the end.

**Rovo tip:** start a **new chat** for every prompt (Ask Rovo > agent picker > ProofPass Copilot).
**Edge InPrivate** is needed only for steps 6 and 7 (the student).

## A. Start (1 min, terminal in the repo)
1. Run `node tools/seed-demo.mjs --verify`. Expected: **VERIFY OK**.
2. Run `node tools/seed-demo.mjs --reset-review`. Expected: `would remove: 0 receipt properties, 0 student-update properties, 0 comments, 0 PPW tasks`.

## B. Desk and review (5 min, normal window, as admin)
3. Open Today's Desk (Jira > ADV > Queues > Today's Desk). Expected: header "6 Cases needing review", "0 of 5 Rule changes reviewed", SAMPLE DATA badges, and the sources table shows ONE of two outcomes (both correct; never a mix on one source): **blocked case:** **Live check blocked** and the sentence "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check.", with no "live" claim and no "last confirmed" for that source; **confirmed case:** **Confirmed**, a fingerprint, and "Rule changes confirmed on the live page". Write down which case you saw and the time.
4. Press **Review** on ADV-5. Expected: the box **Why this case is flagged** at the top of the case window (rank 1, several rule changes, what to do next); then in the Rule changes tab the official wording (collapsed) with the build-time sentence.
5. Press **Review** on ADV-2 > Rule changes > first card > Your decision = **Confirm** > Confirm. Expected: green "Confirmed. Decision Receipt rcpt-… saved … Follow-up task PPW-n created." Press Confirm again: "Already confirmed. Nothing new was created."
6. Student update: ADV-2 > **Student update** tab > choose **Simple English** > **Approve and publish to student** > **Yes, publish to the student**. Expected: a notice "Published on <today>. The student sees it in the portal panel for ADV-2.", the tab reads "Student update (1 sent)", and "Already published to the student (1)" lists it. Leave Telugu empty.

## C. Student view (2 min, **Edge InPrivate**)
7. Open https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14/ADV-2 and sign in as the second student login (the "Test Student Two – SAMPLE DATA" account). Expected: Apps > ProofPass shows "Updates from your counsellor" with SAMPLE DATA, the same text as step 6, no internal note in Activity. Then open `.../portal/14/ADV-1`. Expected: "No Access".

## D. Rovo and MCP (4 min)
8. **P1** (new chat): "Which official sources do you track for the Australian Student visa 500, and are they up to date?" Expected: 2 official sources, no invented sources. **Blocked case:** for S1 the build-time sentence and "This is not a live check"; for S2 "not confirmed yet" or the last confirmed time; never the word "live" for a blocked source. **Confirmed case:** each source is reported as confirmed with its time (and fingerprint if shown); nothing says blocked unless the latest attempt was blocked.
9. **P3** (new chat): "Is the official source data still fresh? When was it last checked?" Expected: real times. **Blocked case:** latest live check blocked (HTTP 403), "needs a new live check" or "may be out of date"; the build-time date is not called "last confirmed". **Confirmed case:** the latest live check succeeded at a real time and the answer says the sources are confirmed; no "blocked" and no "stale" unless the times say so.
10. **MCP:** in Claude Code run the tool `get-official-sources` for pack AU-500 (it appears as `mcp__proofpass-forge__get-official-sources`). Expected: 2 sources. **Blocked case:** S1 label "OFFICIAL SOURCE – build-time capture (live check blocked by the site)", `lastConfirmed` null, `latestLiveCheck` blocked 403. **Confirmed case:** `lastConfirmed` has a real time, `latestLiveCheck` is a success, and the label does not say build-time capture. If the tool is missing: Admin > Connected apps > ProofPass > Tools must be **Enabled**.

**Do not claim the block is gone; one pvenkat success does not change production.** On 2026-12-11 the pvenkat test install read both sources successfully, while the production install failed its scheduled checks on 2026-12-10 and 2026-12-11. Record what the production Desk shows today, and write the docs and the video to match that.

**Zero-case display (fixed in 2.8.1, D-053):** with no cases the Desk now reads "0 of 5" rule changes reviewed and "no cases yet, so none reviewed". Do not remove the sample cases before filming anyway.

**Known limitations:**
- If a case has no case facts yet, the Desk cannot match rule changes to it and the reviewed counter can read as fully reviewed. Add case facts in the Case facts tab to see real flags.

## D2. Setup, manual check and student panel (added 2026-12-11, 2.8.0; owner only, 10 minutes)
- **Setup save:** do NOT save Setup on the production demo site while checking or rehearsing. **Save Setup on the production demo site only during the filming take**, with these values: consultancy name "ProofPass Advisory", case project ADV, task project PPW, pack Australia, sign-off "ProofPass Advisory team" (greeting and alert days at their defaults). Rehearse the click path on a different site (for example pvenkat, see PVENKAT_FRESH_INSTALL_TEST.md). Expected after Save: "Saved" notice, then the Desk with the business name as the heading. **A saved Setup cannot be reset to the unsaved first-run state** (no button, script or storage reset exists; see "Setup edit and reset" in docs/submission/VIDEO_SCRIPT_FINAL.md), so the empty Setup form can be filmed only once on this site. It can be edited again by a Jira admin (the form opens pre-filled).
- **One REAL Record my check:** on the Official sources table press **Record my check**, open the official page in your own browser, look for the wording, then record what you actually saw. Never record a check you did not do. Expected: a "Manual check" line with today's date, never called live. Then run P21 ("Has a counsellor checked the official sources by hand, and how fresh is that?") in a new Rovo chat and tell Claude Code so the recorded variant can be evaluated.
- **Student panel in Edge InPrivate:** steps 6 and 7 above already cover it; also check the footer text of the update shows the sign-off line only if one is saved.
- **Intake badge:** "Intake starts in N days" CANNOT be seen on the sample data (sample intakes are 2027-02 and 2027-07). Do not try to show it in the video; it is covered by unit tests only.

## E. Confluence and restore (3 min)
11. On the Desk press **Update Confluence page**. Expected: success message; the PPDOS dossier page opens with version +1, wording that matches the Desk (build-time wording if blocked, confirmed wording if confirmed), no "last confirmed null".
12. Restore, terminal: `node tools/seed-demo.mjs --reset-review` (expected: 1 receipt, 1 student-update, 1 comment, 1 PPW task), then `node tools/seed-demo.mjs --reset-review --apply`, then `--reset-review` again (expected 0 / 0 / 0 / 0). On the Desk header the metrics line should read "No decisions yet" (if not: **Reset demo metrics (Jira admin)**, type `RESET DEMO METRICS`; the seed script does not reset these counts). **After the filming take** the saved Setup stays: leave it as saved with the take values (ADV/PPW), which behaves like the defaults apart from the business-name header and no welcome banner. Do not try to clear it.

## Result table
| Step | PASS/FAIL | Note |
|---|---|---|
| 1-2 start | | |
| 3 Desk and source label | | |
| 4 Why this case is flagged | | |
| 5 Confirm | | |
| 6 Publish | | |
| 7 Student view and No Access (InPrivate) | | |
| 8 P1 | | |
| 9 P3 | | |
| 10 MCP | | |
| 11 Confluence | | |
| 12 Restore | | |
| D2 Setup save (fresh site) | | |
| D2 Real Record my check | | |
| D2 Student panel / sign-off | | |

The full 18-step check is `OWNER_CHECK_MASTER.md`; this quick one replaces it for submission.
