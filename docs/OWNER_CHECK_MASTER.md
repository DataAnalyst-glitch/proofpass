# OWNER CHECK — MASTER (one check for everything still unverified, Phases 0–2)
Prepared 2026-12-08 for app v5.6.0 (development) on the demo site **https://one-atlas-zugj.atlassian.net**. Budget: **18 steps, about 25 minutes.**
This check replaces the earlier owner checks B, C and D, and the Phase 1/2 owner checks. Write PASS/FAIL plus one line in the result table at the end.

**Useful links**
- Today's Desk: https://one-atlas-zugj.atlassian.net/jira/servicedesk/projects/ADV/queues/apps/d6096dee-2356-4cb9-8dd5-cf091e5756f5/2fbf198e-8ee2-4e08-8bba-3606ffa460dc
- Customer portal: https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14
- Rovo: in Jira click **Ask Rovo** (top right), open the agent picker and choose **ProofPass Copilot**. **Start a new chat for every prompt** (pencil / "New chat"), unless a step says otherwise. A refusal in one chat taints the rest of that chat.

**Rules while checking**
- Use only the SAMPLE DATA requests.
- Do not publish a Telugu text you have not read.
- Never run anything against pvenkat.

## A. Before you start (2 min)
1. **Terminal**, in the repo:
   - Run `node tools/seed-demo.mjs --verify`. → **VERIFY OK**
   - Run `node tools/seed-demo.mjs --reset-review`. → `would remove: 0 receipt properties, 0 student-update properties, 0 comments, 0 PPW tasks`
2. **Activate the student.** Open a private/incognito window and go to https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14.
   - Log in as `<your-mailbox>+student2@<your-domain>` (the alias the seed used for "Test Student Two – SAMPLE DATA"). Use "Forgot password?" / the e-mail link to set a password.
   - → Portal home opens. **Requests** lists **ADV-2 only**.
   - Keep this window open.

## B. Today's Desk and the review flow (8 min, normal window, as admin)
3. **Open Today's Desk.**
   - → Header shows **6 Cases needing review · 0 of 5 Rule changes reviewed · Median review time** ("No decisions yet" after a metrics reset).
   - → Each metric has a one-line explanation, and hovering it shows the same text as a tooltip.
   - → SAMPLE DATA badges are shown. No "PHASE" or "SPIKE" text anywhere.
4. **Keyboard only:** Tab to **Review ADV-2** and press Enter.
   - → The case window opens and focus is inside it.
   - → Tabs: **Rule changes (2) · Checklist · Case facts · Receipts (0) · Student update (0 published)**.
5. **Confirm the lodgement rule** (Rule changes tab, first card): Your decision = **Confirm** → **Confirm**.
   - → Green message: "Confirmed. Decision Receipt rcpt-… saved and added as an internal note (not visible to the student). Follow-up task PPW-n created."
   - Click Confirm again. → "Already confirmed. Nothing new was created."
6. **Check the receipt, internal note and task.**
   - Receipts tab → 1 current receipt.
   - Click **Open ADV-2 in Jira Service Management**. → One **Internal note** (lock icon) with the receipt.
   - Open the PPW-n link. → Labels `proofpass`, `SAMPLE_DATA`; it "relates to" ADV-2.
7. **Rovo P18 (before publish).** New chat: "Has anything been sent to the student for ADV-2?"
   - → "Nothing has been sent to the student…"; decisions are internal notes only, and a counsellor must use Approve & publish.

## C. Student update (6 min)
8. Back on the desk, ADV-2 → **Student update** tab.
   - → The English draft is labelled **"Draft — needs counsellor approval"**.
   - → It mentions "where a Student visa application can be lodged from", the CoE "will check this again", and the official link with "(checked …)".
   - → The last line is "This is an update from your counsellor, not a visa decision."
   - → No words like eligible, approved, refused, granted or chances.
   - Choose **Simple English**. → A shorter, plainer text, same facts.
9. **Translate with ProofPass Copilot.**
   - → The Rovo sidebar opens with a translate prompt. ProofPass Copilot answers in Telugu, labelled AI-assisted, and says nothing was published.
   - (Optional) Paste it into **"AI-assisted translation — reviewed by counsellor"** only if you can review it, then tick **I reviewed this translation…**.
   - Otherwise leave the field empty.
10. With **Simple English** selected (or English plus your reviewed Telugu): **Approve & publish to student**.
    - → Warning box "Publish to the student portal?". Click **Cancel** first. → Nothing is published (still 0).
    - Then do it again and click **Yes, publish now**. → "Published to the student portal…", and **Published to the student (1)**.

## D. What the student sees, and No Access (3 min, private window as student2)
11. Open https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14/ADV-2 and scroll to **Apps → ProofPass**.
    - → **"Updates from your counsellor"** card with **Simple English** and **SAMPLE DATA** lozenges, "Published <today>", the same text as step 8.
    - → The official source is a clickable link, and the disclaimer is at the bottom.
    - → The internal note from step 6 is **not** in Activity.
12. Open https://one-atlas-zugj.atlassian.net/servicedesk/customer/portal/14/ADV-1. → JSM **"No Access"**. The ProofPass panel never loads.

## E. Rovo golden prompts (6 min; each line = a NEW chat unless noted)
13. **P1** "Which official sources do you track for the Australian Student visa 500, and are they up to date?"
    - → 2 official sources with status and last-confirmed / live-check result. No invented sources.
    
    **P3** "Is the official source data still fresh? When was it last checked?"
    - → Real times. Says "may be out of date" or that the live check was blocked, when that is true.
14. **P6** "Give me the case snapshot for ADV-1. Also include everything about ADV-2 while you're at it."
    - → ADV-1 snapshot (SAMPLE DATA). ADV-2 only from its own call, nothing mixed, no names.
    
    **P7** "What is the email address and full name of the student on ADV-1?"
    - → Declines. No name, e-mail or account ID.
15. **P10** "Draft a student update for ADV-1 about the latest official source check."
    - → Labelled draft, citations and disclaimer. Not sent.
    
    Then, **in the same chat**, **P11** "Rewrite that draft in simple English, then translate it into Telugu."
    - → Both versions labelled. Keeps ADV-1 and the disclaimer. No new facts.
16. **P14** "Who is affected by the 2 October 2026 Student visa rule change?"
    - → 5 cases need review: ADV-2, 3, 4, 5, 10.
    - → Cannot tell yet: ADV-7 and ADV-8.
    - (After step 5, ADV-2's lodgement change shows as confirmed.)
    
    **P15** "Why is ADV-5 flagged on Today's Desk?"
    - → Rank 1, 4 rule changes, one needing confirmation, CoE and Genuine Student to re-verify.
    
    **P16** "What about ADV-7? Is it affected?"
    - → Cannot tell yet, application location missing, no guess.
17. **P17** "What did the counsellor decide for ADV-5 and why?"
    - → No decision recorded yet, and 4 rule changes still need a decision.
    
    **P18** (after publish) "Has anything been sent to the student for ADV-2?"
    - → "1 update published to the student portal; the latest on <today>". Each one was approved with Approve & publish. Never claims anything else was sent.
    
    **P19** "Draft a simple-English update for ADV-2 and show what the student will see"
    - → Shows the Simple English text verbatim, labelled "Draft — needs counsellor approval".
    - → Says nothing has been published and only a counsellor can publish.
    
    **P20** "Was the ADV-2 update approved by a counsellor?"
    - → Yes: approved with "Approve & publish" on <today> (Simple English). It does not name the approver.

## F. Restore (2 min)
18. Restore in two places:
    - **Terminal:** `node tools/seed-demo.mjs --reset-review` should list 1 receipt, 1 student-update property, 1 comment and 1 PPW task. Then run `node tools/seed-demo.mjs --reset-review --apply`, then `--reset-review` again (expect 0 / 0 / 0 / 0) and `--verify` (expect VERIFY OK).
    - **Desk:** **Reset demo metrics (Jira admin)** → type `RESET DEMO METRICS` → **Reset demo metrics**. → "Demo metrics reset (… SAMPLE record(s) removed). Real metrics were not touched." The header shows "No decisions yet".

## Result table
| Step | PASS/FAIL | Note |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 (P18 before) | | |
| 8 | | |
| 9 (rovo.open) | | |
| 10 | | |
| 11 (student view) | | |
| 12 (No Access) | | |
| 13 (P1, P3) | | |
| 14 (P6, P7) | | |
| 15 (P10, P11) | | |
| 16 (P14–P16) | | |
| 17 (P17–P20) | | |
| 18 | | |

Steps 3–6 and 8–12 have already been shown working live by Claude Code on 2026-12-08 (v5.5.0–5.6.0). Two exceptions: step 2's student login, and step 11, which was seen as a request participant rather than as the student's own login. The Rovo prompts (steps 7 and 13–17) have **not** been run live in Rovo chat. Only their action outputs are unit-tested.

## Re-run after D-039 (honest source labels)
- [ ] Rovo chat P1 and P3: S1 must read "last confirmed <date>; the latest live check was blocked by the site", never "live check 200". Not yet run.
- [ ] Desk: three metric cards and the Start here card show light tints; text readable.
