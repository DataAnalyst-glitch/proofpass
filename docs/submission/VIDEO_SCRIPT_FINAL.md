# Video script (final): English, target 4:22, hard limit 4:30 (updated 2026-12-11 for 2.8.0: Setup shot added, later shots tightened)

Rules (RULES_VERIFIED): under 5 minutes, only the first 5 minutes are reviewed, YouTube, **public**. This script: **no music, no third-party logos, no real emails or avatars, no install link on screen, no logo slides, only the app running in Jira and Rovo.**
Narration pace: about 140 words a minute, calm. Every number below is on the production demo site after the owner check restore (docs/OWNER_CHECK_QUICK.md, step 12). Sample cases are labelled SAMPLE DATA on screen; say so once.

## Before you press record
- Edge InPrivate window 1920x1080, one tab, bookmarks bar hidden, notifications off (Windows: Focus assist on).
- Run the restore: `node tools/seed-demo.mjs --reset-review --apply`, then confirm `--reset-review` shows 0/0/0/0. The Desk header must read "6 Cases needing review" and "0 of 5 Rule changes reviewed".
- Second Edge InPrivate window (student view) signed in as the "Test Student Two – SAMPLE DATA" login, on the ADV-2 portal page. **Crop or avoid the top-right profile area** so no email or avatar shows; do not open the profile menu.
- Admin Tools page open in the admin window for the MCP shot (no terminal; it is not shown).

## Shots
| # | Time | On screen (exact action) | Narration (read exactly) |
|---|---|---|---|
| 1 | 0:00-0:18 | Today's Desk, admin window, scrolled to the top, mouse still. Slow zoom to the list | "A study-abroad counsellor looks after dozens of students. Each case depends on personal facts, and the rules change on a government web page. When a rule changes, who is affected? Today the answer is usually a spreadsheet and a guess." |
| 2 | 0:18-0:42 | Point at the three numbers: "6 Cases needing review", "0 of 5 Rule changes reviewed", median review time. Then the **Start here** card on ADV-5 | "This is ProofPass, a Forge app inside Jira Service Management. Every case is a request. The Desk ranks the cases and says where to start. Six cases need review, and none of the five rule changes has been reviewed yet. All of this is sample data, labelled as such." |
| 2b | 0:38-0:52 | Click **Set up ProofPass** in the welcome banner. The Setup form shows: business name, case project, task project, country pack. Hold 3 seconds, then press **Cancel**. **Do NOT press Save** (it would change the production config). | "Any consultancy can set this up in about a minute: its own business name and its own Jira project names. Nothing else to install." |
| 3 | 0:52-1:20 | Click **Review** on ADV-5. Show the box **Why this case is flagged**, then the **Checklist** tab with CoE and Genuine Student marked "Check again" (tab "Checklist (2 to check)") | "Why is this case first? The box at the top tells the counsellor in plain words: four rule changes match the facts recorded on this case, and two checklist items were verified before the rule changed, so they need checking again. No guessing, and no documents. Only case facts and statuses." |
| 4 | 1:20-1:46 | **Rule changes** tab. Expand the official wording on the 2 October change; show the wording, the official link and the build-time sentence | "Here is the rule change itself. The official wording is shown with a link to the official page, and a sentence saying how it was verified. The code matches the rule to the case facts. The counsellor sees the evidence before any advice." |
| 5 | 1:46-2:14 | Close ADV-5. Open **ADV-2** > Rule changes > first card > Your decision **Confirm** > **Confirm**. Show the green message with the receipt and PPW task; open the **Decisions (1)** tab | "Now a decision. The counsellor confirms the change for this student. ProofPass saves a signed decision receipt as an internal note, and creates one follow-up task in Jira. Pressing Confirm again creates nothing new. Every consequential step is one human click." |
| 6 | 2:14-2:38 | **Student update** tab. Choose **Simple English**, show the preview "Step 2 of 3: preview what the student will see", press **Approve and publish to student**, then **Yes, publish to the student** | "The student update is only a draft until a counsellor reviews it and approves it. The preview shows exactly what the student will see. It says what changed, links the official source, and ends: this is an update from your counsellor, not a visa decision. The counsellor chooses plain English, approves, and publishes." |
| 7 | 2:38-2:57 | Switch to the student window, ADV-2 portal page, **Apps > ProofPass**: "Updates from your counsellor". Then briefly show ADV-1 returns **No Access** | "This is what the student sees: only what the counsellor approved. Nothing internal, no receipt. And another student's request shows No Access." |
| 8 | 2:57-3:28 | Back in admin window, open **Ask Rovo**, pick **ProofPass Copilot**, new chat. Type: "Which official sources do you track for the Australian Student visa 500, and are they up to date?" Let the answer finish, read the build-time sentence aloud | "The Rovo agent, ProofPass Copilot, explains but never decides. I ask which official sources are tracked and whether they are up to date. It answers from the app's own data: two Home Affairs pages. The first was verified from the official page at build time on 8 December; the live check is blocked by the site, and the agent says this is not a live check. The second is not confirmed yet." |
| 9 | 3:28-3:46 | MCP shot: only the admin **Connected apps > ProofPass > Tools** page, showing the single tool `get-official-sources` enabled. No terminal, no other app. Crop out the account menu and any email | "The same data is available as a Rovo MCP tool for other agents. One read-only tool, get-official-sources. It exposes no case data. An administrator switches it on here, and any MCP-compatible client can then ask which official sources are tracked and how they were verified." |
| 10 | 3:46-4:06 | Back on the Desk, scroll to the **Official sources** table. Point at "Live check blocked", the sentence, and **Open official page**; do not press Check sources now | "Why the honesty? The Home Affairs site blocks automated checks from the cloud. ProofPass never bypasses that, and never calls a blocked check live. It shows the build-time capture as exactly that, shows the latest check separately, and links the official page, so a counsellor can verify by hand." |
| 11 | 4:06-4:16 | Hold on the Desk with the list visible, no movement | "ProofPass: every student's case, every rule change, one desk." |

Total narration is about 485 words (about 3:30 spoken; the rest is screen action). Timeline ends at 4:16, so 14 seconds under the 4:30 limit. Estimates, not a measured recording: time the dry run and trim if over.

## Honesty and consistency checks while recording
- Say "five rule changes" and "six cases needing review". Do not say "six rule changes".
- The only word "live" you speak is in "the live check is blocked" or "not a live check".
- Do not press **Check sources now** on camera.
- Do not show the install link, App ID, any email address, the admin console URL bar with tokens, or the Atlassian account menu.
- Describe ProofPass only as a case-tracking app inside Jira; name no other product.

## Decision recorded (shot 9)
Owner decision 2026-12-10: shot 9 shows only the admin Tools page, with no terminal and no third-party branding.

## Recording tips (Windows)
- **Xbox Game Bar:** Win+G > Capture > record (Win+Alt+R starts and stops). It records one window only, so open Edge InPrivate first and focus it. Files land in Videos\Captures. Mic must be your own voice, no music.
- **OBS Studio:** Scene > Window Capture (Edge) at 1920x1080, 30 fps, MP4, mic on, desktop audio off (so no system sounds).
- Resolution 1080p, browser zoom 100 to 110 percent so the text is readable. Hide bookmarks (Ctrl+Shift+B), close other tabs.
- Do one dry run without recording to learn the click path. Pause 1 second after each click so cuts are easy.
- Trim the start and end in Clipchamp (Windows). Check the final length is under 4:30.

## YouTube
- **Title:** ProofPass: every student's case, every rule change, one desk (Forge app for Jira Service Management)
- **Description:** "ProofPass is an Atlassian Forge app for study-abroad counsellors. Today's Desk ranks each student's case, shows who is affected when an official visa rule changes, records the counsellor's decision with a signed receipt, and publishes only counsellor-approved updates to the student. A Rovo agent explains the data and an MCP tool exposes the official-source status. All cases shown are fictional sample data. Built for Codegeist 2026. The official source blocks automated checks, so ProofPass labels a build-time capture honestly and never calls it a live check."
- **Visibility: Public** (unlisted and private are not accepted by Devpost). Audience: "No, it's not made for kids". Do not add the install link to the description.

## Verification of numbers and keys spoken (against docs/ux/SMOKE_2_8_0.md and the 2.8.0 production Desk text read 2026-12-11)
| Spoken | Source | Status |
|---|---|---|
| "Six cases need review" | smoke: 6 cases needing review, out of 10 cases | verified |
| "none of the five rule changes has been reviewed" | smoke: 0 of 5 rule changes reviewed | verified |
| ADV-5 is where to start; "four rule changes match" and "two checklist items ... check again" | smoke: ADV-5 first, "Affected by 4 unreviewed rule changes", "2 items to check again" | verified |
| "CoE and Genuine Student" items named in the Checklist tab | earlier owner check only; not in the 2.8.0 smoke | unverified for 2.8.0 |
| ADV-2 Confirm, receipt, PPW task, Decisions (1) | not exercised on 2.8.0 production (it changes data) | unverified for 2.8.0; re-run the owner check before recording |
| Student update preview text and Simple English | not exercised on 2.8.0 | unverified for 2.8.0 |
| Student view ADV-2, ADV-1 No Access | not exercised on 2.8.0 | unverified for 2.8.0 |
| Agent answer (two Home Affairs pages, 8 December, second not confirmed yet) | eval 2.8.0: P1 3 of 3 | verified |
| Setup form fields (name, projects, country) | smoke: form opened, Cancel pressed | verified (fields); greeting, sign-off and alert days are NOT mentioned in the script on purpose |
| "Sample data" labels | smoke: SAMPLE DATA badges | verified |
Reminder: the Desk must be restored (OWNER_CHECK_QUICK step 12) before recording so the numbers above hold. Not mentioned on purpose: greetings, document checklist, any visa deadline, student profile, CRM, Teamwork Graph, the intake badge (not visible on sample data).
