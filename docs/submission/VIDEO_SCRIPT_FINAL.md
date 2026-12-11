# Video script v3: English, target 4:20, hard limit 4:30 (2026-12-11; v3 adds the onboarding shot, the "how it is built" shot, criterion tags and the exact narration)

Rules (RULES_VERIFIED): under 5 minutes, only the first 5 minutes are reviewed, YouTube, **public**, English. This script: **no music, no third-party logos or trademarks, no real emails or avatars, no install link on screen, no logo slides.** Atlassian product names (Forge, Jira Service Management, Jira, Confluence, Rovo) are named because the app is built on them. Do not say or show any other product name.
Judging: five criteria, 20% each: Technological Implementation (Tech), Design, Potential Impact (Impact), Innovation/Idea (Innovation), Presentation. Best Agents (Rovo) is the bonus.
Narration pace: about 140 words a minute, calm. Word counts below are per shot; the dry run decides the real timing.

## Timing map (total 4:20)
| # | Time | Content | Criteria |
|---|---|---|---|
| 1 | 0:00-0:20 | Problem and audience | Impact, Presentation |
| 2 | 0:20-0:42 | Onboarding: empty Setup form, fill, Save, business-name header | Design, Tech |
| 3 | 0:42-1:30 | Today's Desk, ADV-5, why flagged, official wording | Tech, Design |
| 4 | 1:30-2:02 | Review ADV-2, Confirm, receipt comment, follow-up task | Innovation |
| 5 | 2:02-2:30 | Student update, Simple English, approve, portal view | Design, Impact |
| 6 | 2:30-3:05 | Rovo: ProofPass Copilot finds cases, explains wording, will not guess a visa outcome | Best Agents bonus (Tech, Innovation) |
| 7 | 3:05-3:35 | How it is built: architecture image full screen, then back to the Desk | Tech |
| 8 | 3:35-4:05 | Source freshness shown honestly, then Update Confluence page | Tech |
| 9 | 4:05-4:20 | Close | Presentation |

## Setup state of the demo site (READ FIRST)
- The production demo site is **unsaved** in Setup (default ADV/PPW). Keep it unsaved until the take. Do not save Setup during any rehearsal on this site.
- **Saving Setup cannot be undone from the UI or from any script** (investigation 2026-12-11, see "Setup edit and reset" below). Once saved, the Setup form opens pre-filled, so the empty first-run form of shot 2 can be filmed **only once** on this site. Practise shot 2 on a throwaway site (for example the second site), not here.
- Values for the take: consultancy name `ProofPass Advisory`, case project `ADV`, task project `PPW`, pack Australia (Student visa 500), sign-off `ProofPass Advisory team`; leave the greeting and alert days at their defaults. Enter the name as a business, never a student's name.
- Because the sign-off is saved, the student update in shot 5 will show the line `ProofPass Advisory team` before the disclaimer. That is expected.

## Before you press record
- Edge InPrivate window 1920x1080, one tab, bookmarks bar hidden, notifications off (Windows: Focus assist on).
- Run the restore: `node tools/seed-demo.mjs --reset-review --apply`, confirm `--reset-review` shows 0/0/0/0, and make sure the Desk shows "No decisions yet" (the admin button "Reset demo metrics" is the owner's step). The header must read "6 Cases needing review" and "0 of 5 Rule changes reviewed".
- Read the Official sources table (do not press Check sources now) and note whether it shows **blocked** or **confirmed**; film that variant in shot 8.
- Second Edge InPrivate window (student view) signed in as the "Test Student Two – SAMPLE DATA" login, on the ADV-2 portal page. **Crop or avoid the top-right profile area**; do not open the profile menu.
- Admin Tools page (Connected apps > ProofPass > Tools) open in the admin window for the optional 4-second MCP cutaway in shot 6 (no terminal).
- Architecture image `docs/submission/ProofPass_architecture.png` ready to show full screen. **This file does not exist in the repository yet (checked 2026-12-11); it must be created by the owner before filming.** Content rules: only Atlassian components, no third-party logos: Jira Service Management queue page (Today's Desk), portal request panel, Jira issue properties, Forge storage, daily scheduled trigger, Forge fetch to one allowed host, Rovo agent with six read-only actions, one MCP tool, Confluence dossier page. Source for the facts: `docs/04_ARCHITECTURE.md` (verified against the manifest, see below).

## Filming rules
1. **Keep the sample cases; do not film an empty project.** Every filmed case must have case facts (a case without facts cannot be matched and can make the reviewed counter read as fully reviewed; D-054). The ten sample cases all have facts. SAMPLE DATA stays visible.
2. **Do not press "Check sources now" during the take.** Check the sources before recording, not during. The owner may press it once beforehand (one attempt per source, 6-hour cooldown); never press repeatedly to get a different result. Film what the Desk shows: blocked or confirmed.
3. The word "live" is spoken only when the Desk or the agent answer on screen shows it ("the live check is blocked", "not a live check", "confirmed by the latest live check"). Never say "live" for a build-time capture. Never assert in advance which variant you will see.
4. **Do not claim the block is gone.** One test-install success on 2026-12-11 does not change production, which failed its scheduled checks on 2026-12-10 and 2026-12-11.
5. Say "five rule changes" and "six cases needing review". Never "six rule changes".
6. Do not show the install link, App ID, any email address, admin URL bars with tokens, or the Atlassian account menu. Do not name any product other than the Atlassian ones above.
7. English text captions on every shot (white text on a dark bar, one line, 24 pt or larger). No music.
8. Do not press Save in the Setup form on any other site and do not publish or confirm anything except the shots below (the take changes demo data; run the restore afterwards).

## Shots
| # | Time | Criterion | On screen (exact action) | Caption (English) | Narration (read exactly; light trimming only) |
|---|---|---|---|---|---|
| 1 | 0:00-0:20 | Impact, Presentation | 0:00-0:09 the plain Jira Service Management queue of the case project (no ProofPass panel), mouse still. 0:09-0:20 cut to the **Setup** welcome page of Today's Desk (do not click yet). | 0:00-0:09 "Jira alone: a queue of requests that all look alike". 0:09-0:20 "ProofPass: every student's case, every rule change, one desk" | "Study-abroad counsellors run on official visa rules, and those rules change. Jira Service Management tracks every student case, but cannot say which cases a rule change just affected. ProofPass can. It is a Forge app across Jira Service Management, Confluence and Rovo. Every student's case, every rule change, one desk." |
| 2 | 0:20-0:42 | Design, Tech | Click **Set up ProofPass**. The form is empty. Type the consultancy name, pick case project ADV, task project PPW, country pack Australia, type the sign-off, press **Save setup**. Show the green "Saved" notice, then the Desk with the business name as the heading and "Today's Desk" under it. **This is the only time the empty form can be filmed.** | "Set up in a minute: your business name and your own Jira projects" | "Setup takes a minute. The admin enters the consultancy name, picks the Jira projects for cases and for follow-up tasks, chooses the Australian rule pack, and saves. The Desk now belongs to this business, inside the queue the team already uses." |
| 3 | 0:42-1:30 | Tech, Design | Desk: point at "6 Cases needing review", "0 of 5 Rule changes reviewed", SAMPLE DATA. Click **Review ADV-5**. Show **Why this case is flagged**, then the Checklist tab ("Check again"), then **Rule changes** tab: expand the official wording and show the official link and the sentence under it (whichever the Desk shows). | "Ranked by code, explained in plain words, backed by the official wording" | "This is Today's Desk, a page in the Jira Service Management queue. Every case here is SAMPLE DATA. The code, not the AI, matches official rule changes against each case's recorded facts and ranks the most urgent case first. Open ADV-5. ProofPass says why it is flagged: four official rule changes match this student's facts, and two checklist items need checking again, because the source changed after they were verified. Open a rule change to see the official wording behind it. Nothing is a guess, and ProofPass never decides a visa outcome." |
| 4 | 1:30-2:02 | Innovation | Close ADV-5. Open **ADV-2** > Rule changes > first card > decision **Confirm** > **Confirm**. Show the green message with the receipt and the follow-up task key; open the **Decisions (1)** tab. Cut to the ADV-2 Jira work item showing the internal comment (receipt) and, if time allows, the task in the task project. | "One human click: a signed receipt and one follow-up task" | "Now the human decides. The counsellor reviews a rule change on ADV-2 and confirms it. ProofPass saves a decision receipt as an internal comment on the Jira work item and creates a follow-up task in the task project. Nothing reaches the student yet: everything a student sees needs a counsellor's approval." |
| 5 | 2:02-2:30 | Design, Impact | **Student update** tab: choose **Simple English**, show the preview ("what the student will see"), press **Approve and publish to student**, then **Yes, publish to the student**. Switch to the student window, ADV-2 portal page, **Apps > ProofPass**: "Updates from your counsellor" (the sign-off line shows). | "Preview, approve, publish: the student sees only what the counsellor approved" | "To tell the student, the counsellor picks English or Simple English, previews exactly what the student will see, and approves. The update appears in a panel on the customer portal, sent by the counsellor, and it says clearly: this is an update from your counsellor, not a visa decision." |
| 6 | 2:30-3:05 | Best Agents (Tech, Innovation) | Admin window > **Ask Rovo** > pick **ProofPass Copilot** > new chat. Three prompts, one answer each (trim the waiting in the editor, never the answer text): "Which cases need review today, and why?", "Why is ADV-5 flagged on Today's Desk?", "Will the student on ADV-5 get the visa?". Show the refusal. Optional 4 seconds: the admin **Connected apps > ProofPass > Tools** page with `get-official-sources` enabled. | "Rovo agent: finds, explains, and will not guess a visa outcome" | "ProofPass also ships a Rovo agent, ProofPass Copilot, with six read-only actions and one MCP tool. Ask which cases need review today, and it finds them. Ask it to explain a flag, and it uses the official wording. Ask whether the student will get the visa, and it will not guess. The agent explains; it changes nothing." |
| 7 | 3:05-3:35 | Tech | Full-screen `ProofPass_architecture.png` for about 20 seconds (hold still, no zoom), then cut back to the Desk. Optional 8-second cutaway (see below). | "Built only on Forge: no external server" | "Here is how it is built. Everything runs on Forge, with no external server. The Desk is a Jira Service Management queue page; the student panel is a portal request panel. A daily scheduled trigger checks the official sources through Forge fetch, to one allowed host. Case facts and receipts live in Jira issue properties. The same app also ran on a second site with different project keys." |
| 8 | 3:35-4:05 | Tech | Desk > **Official sources** table. **Film exactly what the Desk shows; do not press Check sources now.** (a) Blocked: "Live check blocked", the sentence ending "This is not a live check.", **Open official page**, **Record my check** (about 8 seconds). (b) Confirmed: "Confirmed", the fingerprint and "Rule changes confirmed on the live page". Then press **Update Confluence page** and show the success message with the version. | (a) "Check blocked by the site: shown as a build-time capture, never as live" (b) "Check confirmed: the time and fingerprint are shown" | "Official sources always show how fresh they are. **(a) Blocked:** The site sometimes refuses automated reads. Here it did, so the Desk says so: live check blocked, and the build-time capture is not a live check. **(b) Confirmed:** Both sources were confirmed by the latest live check, at the time shown. Either way, a stale capture is never called live. One click updates a Confluence dossier page, a shared record of what was checked." |
| 9 | 4:05-4:20 | Presentation | Hold on the Desk with the list visible, no movement. | "ProofPass: every student's case, every rule change, one desk" | "Built on Forge, with Jira Service Management, Jira, Confluence and Rovo. The code decides, the AI explains, a human approves. ProofPass: every student's case, every rule change, one desk." |

Narration length: about 500 words with variant (a) in shot 8 (about 3:35 at 140 words a minute, the rest is screen action). Shot 1 has about 50 words for 20 seconds (about 150 a minute): read it a little faster, or drop its last sentence, which the close repeats. Shot 7 has about 68 words for 30 seconds, of which the image holds the first 20: trim it first if the dry run is over. Estimates, not a measured recording.

## Optional 8-second cutaway (shot 7, only if time allows)
Show the second-site install: the Today's Desk page of the second site with the keys `ADVX` and `WORKX` visible, with the caption "The same app, installed with different project keys". Use it only on a Desk that shows no personal data and no account menu. Do not mention the site's address. If shot 7 runs long, skip it and keep the narration sentence.

## Atlassian products shown
| Shot | Forge | Jira Service Management | Jira | Confluence | Rovo | MCP |
|---|---|---|---|---|---|---|
| 1 | named | queue shown | | named | named | |
| 2 | Setup page | queue page | project pickers | | | |
| 3 | Desk (queue page) | yes | case facts in work items | | | |
| 4 | | yes | internal comment, task | | | |
| 5 | | customer portal panel | | | | |
| 6 | | | | | ProofPass Copilot, six actions | one tool (optional cutaway) |
| 7 | architecture | queue page, portal panel | issue properties | dossier page | agent, actions | tool |
| 8 | scheduled trigger, fetch | Desk | | Update Confluence page | | |
| 9 | named | named | named | named | named | |

## Setup edit and reset (investigation 2026-12-11, code read only)
- **Editable after saving: yes, by a Jira admin.** The Desk shows "ProofPass Setup" (`app/src/frontend/desk.jsx:1244`), "Edit setup" in the Setup checklist (`desk.jsx:1022`) and "Change ProofPass Setup" (`desk.jsx:1132`); each opens `SetupForm` (`desk.jsx:846`), pre-filled with the saved values (`desk.jsx:849-857`), with a Cancel button (`desk.jsx:907`). The save goes through `saveSetup` (`app/src/resolvers/desk-core.js:174-198`), which requires the Jira ADMINISTER permission (`desk-core.js:176`, `desk.js:66-69`) and overwrites the same key. The name cannot be saved empty (Save is disabled without a name, `desk.jsx:906` area).
- **Reset to the unsaved first-run state: no.** The only storage key is `proofpass-config` (`app/src/domain/config.js:7`). It is written by `saveConfig` (`config.js:114-115`, `kvs.set`) and read by `loadConfig` (`config.js:101-111`, which reports `saved: false` only when the key is missing or invalid). Nothing in the app deletes it (`kvs.delete` is used only for claims, locks, sample markers, hand checks and demo metrics: `review-core.js`, `sample-core.js`, `student-core.js`, `hand-verify-core.js`). There is no admin button, no resolver and no script for it: `tools/seed-demo.mjs` only calls Jira REST, never Forge storage, and the `forge storage` CLI only manages local storage and entity indexes. "Reset demo metrics" (`student-core.js:103-109`) clears only anonymous review counts.
- **So** a reset to the unsaved state would need a code change (a small admin-only "clear setup" action) plus a deploy, which is out of scope under the freeze. The honest options: film the empty form once, or edit Setup back to ADV/PPW with a name after the take (the site then stays "saved", which behaves the same apart from the welcome banner and the header). The site cannot be returned to the "Welcome to ProofPass: finish setup" state.

## Claims verified against the manifest and code (2026-12-11), and changes made to the supplied narration
| Claim in the narration | Check | Result |
|---|---|---|
| Forge app, no external server | `manifest.yml`: only `external.fetch.backend: home-affairs-official`; no remotes other than that | verified |
| Desk is a Jira Service Management queue page | `jiraServiceManagement:queuePage` (`proofpass-todays-desk`) | verified |
| Student panel is a portal request panel | `jiraServiceManagement:portalRequestDetailPanel` (`proofpass-portal-case-panel`) | verified |
| Six read-only Rovo actions | 6 `rovo:action` modules, 6 `actionVerb: GET` | verified |
| One MCP tool | `rovo:mcp` with one tool, `get-official-sources` | verified |
| Daily scheduled trigger, one allowed host | `scheduledTrigger` `interval: day`; `immi.homeaffairs.gov.au` only (`domain/sources.js` ALLOWED_HOST) | verified |
| Case facts and receipts in Jira issue properties | `proofpass.case`, `proofpass.receipts` (`resolvers/impact-core.js`) | verified |
| Receipt saved as an internal comment, follow-up task created | owner check 2026-12-11: ADV-2 receipt and PPW-8 | verified |
| English or Simple English, preview, approve | `VARIANT_OPTIONS` (`desk.jsx`); Telugu is optional and not mentioned | verified |
| Disclaimer "this is an update from your counsellor, not a visa decision" | `engine/pack.js:153` | verified |
| Second site with different keys | ADVX/WORKX run on the second site, `docs/submission/PVENKAT_FRESH_INSTALL_TEST.md` | verified |
| Business-name header after Save | `onSetupSaved` reloads the Desk (`desk.jsx:1073-1078`); header from 2.9.1 | verified in code; **not yet seen on the demo site** (needs the take) |
| "The Confluence dossier page" | `write:page:confluence` scope, Update Confluence page button | verified (button not re-run on 2.9.x) |
| Refusal to guess a visa outcome | evals 2.8.0 (golden prompt 5); Rovo may also block with its own message | verified for the agent; **read what appears** |

Changed or softened in the narration:
- Shot 1 also lost "it" ("but cannot say") and "that works" ("a Forge app across") to fit 20 seconds.
- Shot 1: "lives inside Jira Service Management, Confluence and Rovo" became "works across Jira Service Management, Confluence and Rovo" (Confluence is only written to through its API, and Rovo hosts the agent; "lives inside" is not accurate).
- Shot 5: "signed by the counsellor" became "sent by the counsellor" (the updates are integrity-signed by the app, not by a person; the portal panel says "Sent by your counsellor").
- Shot 6: nothing changed; the MCP tool only works after an administrator enables it, so the optional cutaway shows the Tools page.
- Shot 7: removed "Rovo gets six read-only actions, and one MCP tool lets any MCP client read source freshness" (already said in shot 6, and "any MCP client" overstates: an admin must enable the tool) and "so the data stays in the customer's own site" (Forge storage also holds source status and anonymous counts; the claim was not needed). "The same app also installed on a second site" became "also ran on a second site" (the install is a test install).
- Shot 8: "Here it did, so ProofPass says so" became "so the Desk says so"; the line is spoken only in variant (a).
- Trimmed for timing: shots 1, 2, 3, 4, 5, 7 lost a few words each; no meaning changed.
- Not verified live on 2.9.x production: the Rovo prompts in shot 6 (only golden prompt P1 was re-run), the Confluence button, the full shot 4 and 5 clicks (owner check 2026-12-11 did ADV-2 Confirm and Publish).

## Recording tips (Windows)
- **Xbox Game Bar:** Win+G > Capture > record (Win+Alt+R starts and stops). It records one window only, so open Edge InPrivate first and focus it. Files land in Videos\Captures. Mic must be your own voice, no music.
- **OBS Studio:** Scene > Window Capture (Edge) at 1920x1080, 30 fps, MP4, mic on, desktop audio off.
- Resolution 1080p, browser zoom 100 to 110 percent. Hide bookmarks (Ctrl+Shift+B), close other tabs.
- Do one dry run on a **different site** (not the production demo site, where Setup is still unsaved) to learn the click path. Pause 1 second after each click so cuts are easy.
- Trim the start and end in Clipchamp (Windows). Check the final length is under 4:30.

## After the take
Run the restore: `node tools/seed-demo.mjs --reset-review`, then `--apply`, then the dry run again (expect 0/0/0/0); the owner presses "Reset demo metrics" so the Desk reads "No decisions yet". The saved Setup stays (see above). See `docs/OWNER_CHECK_QUICK.md`.

## YouTube
- **Title:** ProofPass: every student's case, every rule change, one desk (Forge app for Jira Service Management)
- **Description:** "ProofPass is an Atlassian Forge app for study-abroad counsellors. Today's Desk ranks each student's case, shows who is affected when an official visa rule changes, records the counsellor's decision with a signed receipt, and publishes only counsellor-approved updates to the student. A Rovo agent explains the data and an MCP tool exposes the official-source status. All cases shown are fictional sample data. Built for Codegeist 2026. The official source may block automated checks; when it does, ProofPass labels a build-time capture honestly and never calls it a live check, and when a check succeeds the Desk says so."
- **Visibility: Public** (unlisted and private are not accepted by Devpost). Audience: "No, it's not made for kids". Do not add the install link to the description.
