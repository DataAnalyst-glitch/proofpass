# Codegeist 2026 rules audit (P360-57), 2026-12-10

Sources read in Chrome on 2026-12-10: https://codegeist2026.devpost.com/rules (Official Rules, sections 1 to 11) and the live Devpost DRAFT form (field list in `SUBMISSION_FORM_FIELDS.md`). Nothing was submitted. This is a checklist of what the rules say, not legal advice.
Deadline: **Tue 2026-12-22 12:00 pm Pacific** (= 2026-12-23 00:30 IST). Internal submit target 2026-12-22 20:00 IST; feature freeze 2026-12-19. Judging Jan 5 to Feb 3 2027; winners about Feb 15 2027.
Status legend: DONE (evidence exists) / DRAFTED (text ready, owner pastes) / OWNER (only the owner can do it) / OPEN (not done).

## A. Project requirements and eligibility
| # | Requirement (rules section) | Status | Evidence | Owner still must |
|---|---|---|---|---|
| A1 | Built on **Forge**, integrates with at least one of Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo (4, Project Requirements) | DONE | `app/manifest.yml`: JSM queue page + portal panel, Jira issue properties, Confluence page, `rovo:agent`, `rovo:mcp`; app id d6096dee-2356-4cb9-8dd5-cf091e5756f5 | nothing |
| A2 | Choose one **Category** | DRAFTED | Apps for Specialized Industries (education and migration advisory), `DEVPOST_FIELDS_DRAFT.md` | confirm the choice |
| A3 | **Installable in a judge's environment via an installation link**; must run consistently and function as shown in the video | DONE with a caveat | Distribution = "Sharing with anyone", link exists, production 2.5.0 installs on Jira + Confluence on the demo site. Caveat: on a fresh site both official sources return HTTP 403 to Forge egress, so the app shows build-time capture labels (not live). The video and text must show exactly that. | do a clean install test from the link on a site that is not the demo site (see section D) |
| A4 | New project, or existing but updated after 2026-10-27, with a Forge manifest and at least one module | DONE | answer "New" | confirm the start date for the form |
| A5 | Third-party integrations: entrant must be authorized (4) | DONE | the only external call is a plain GET to the public Home Affairs pages with an honest User-Agent; no SDK; nothing bypassed (D-019) | nothing |
| A6 | Original work, solely owned, no IP violation (4, 7) | DONE with note | own code; open-source dependencies are MIT/Apache (package.json). Official wording is quoted (short quotes with source and date). AI assistance disclosed (F10). | confirm you own it solely |
| A7 | No Atlassian financial or preferential support (4) | OWNER | nothing in the repo suggests it | confirm |
| A8 | Eligibility: age of majority, not in a sanctioned country, not an employee or agent of Atlassian/Devpost (3) | OWNER | form has three checkboxes | tick them truthfully |
| A9 | Individual vs Team vs Organization; one Representative (3, 4) | OWNER | form field Submitter Type | choose; for a team, name one Representative |

## B. Submission requirements (rules section 4, "Submission Requirements")
| # | Requirement | Status | Evidence | Owner still must |
|---|---|---|---|---|
| B1 | **Installation link** for the judges (and the form field is required) | OWNER | link exists in the console (Distribution page); NOT stored in git by design. `INSTALL_LINK.md` is gitignored. | copy the link from Developer console > Distribution into `INSTALL_LINK.md` and into the Devpost field. Do not press **Generate new link** after pasting (that disables the old link). |
| B2 | **Written instructions** for every configuration step and integration (4, and "Testing" box) | DRAFTED | `JUDGE_GUIDE_DRAFT.md` path (a): install, create JSM project ADV and Jira project PPW, **Load sample cases** button, Check sources, Rovo agent, optional MCP | paste the "Choose a path" and "Path (a)" parts into the optional Testing box; fill `CONTACT_EMAIL` |
| B3 | **Demo video**: under 5 minutes (judges are not required to watch beyond 5), shows the Project functioning on the device it was built for, **public on YouTube** (form accepts YouTube only; unlisted/private not accepted), English | OPEN | `VIDEO_SHOTS.md` lists shots; no video recorded yet | record, upload as Public, paste the URL. Keep it under 4:45 so a late start is not cut. Add English captions or keep narration in English. |
| B4 | Video must **not include third party trademarks, or copyrighted music or other material unless the Entrant has permission** | OPEN | see section C | follow section C |
| B5 | **Text description** of features and functionality | DRAFTED | `DEVPOST_FIELDS_DRAFT.md` (story skeleton) | edit and paste |
| B6 | **Explain how the project meets the main technology requirement** | DRAFTED | draft names Forge UI Kit, JSM, Jira, Confluence, Rovo agent with 6 GET actions, `rovo:mcp` | paste |
| B7 | **Select Category and Bonus Prize**; provide the write-up for the bonus | DRAFTED | one bonus only (single-choice dropdown). Recommended: **Best Agents - Rovo/Assignable agents** (`rovo:agent` plus 6 reusable `rovo:action`s). The alternative "Best app with Atlassian MCP" also matches (`rovo:mcp`), and the production MCP call is now proven (2026-12-10, `RELEASE_PART2B_REPORT.md` row 8). | DECIDED 2026-12-10 (owner brief): Best Agents; MCP is a one-paragraph extra. |
| B8 | All Submission materials in English (4, Language) | DONE | all text and UI are English | keep the video narration and captions English |
| B9 | App **ID** from the Developer Console (form field) | DONE | `d6096dee-2356-4cb9-8dd5-cf091e5756f5` (same as `app.id` in the manifest) | paste |
| B10 | Submit during the Submission Period; after it ends no edits (5) | OWNER | draft exists (id 1343507, placeholder name and pitch) | submit before 2026-12-22 12:00 PT; the form lets you edit after submitting until the deadline |

## C. Video rule: "no third party trademarks, or copyrighted music or other material unless you have permission"
Exact rule text (section 4, Submission Requirements, the video bullets): the video "must not include third party trademarks, or copyrighted music or other material unless the Entrant has permission to use such material."
What the rules do **not** say: they contain no carve-out, and no statement, for showing the sponsor's own products (Atlassian, Jira, Confluence, Rovo) or for screen recordings. They also require "footage that shows the Project functioning", and the Project must run inside Jira Service Management and Rovo, so those product screens cannot be avoided. Reading: showing the Atlassian product UI that the app lives in, as the working-demo footage the rules ask for, is the lowest-risk use; but the text does not say it is permitted, so keep it minimal. If you want certainty, ask the organizers (the Devpost hackathon page has a contact link) before recording.
| Allowed (low risk) | Avoid |
|---|---|
| Screen recordings of your app running inside Jira, JSM, Confluence and the Rovo chat panel, as the proof that it works | Atlassian logo slides, title cards, intros or outros that use the Atlassian, Jira or Rovo logos or brand artwork |
| Plain words naming the products (voice-over, captions: "Jira Service Management", "Rovo") | Any music at all, unless it is your own or licensed with a written licence that allows use on YouTube. Safest: no music; voice only. |
| Your own app name and your own screens | Logos, stock footage, icons or screenshots of other companies (Anthropic/Claude, OpenAI, Google, GitHub, Devpost, browser logos) in the frame |
| A short, quoted piece of the official Home Affairs wording on screen, with the source named (it is the content of your demo, not a logo) | Lingering on the Australian Government crest or the Home Affairs site header; show the link text or the app's own quote box instead |
| Fictional SAMPLE DATA only | Real people: your own email, avatar, name, other users' avatars; browser tabs with other sites; the install link or tokens on screen (blur or crop; also keeps the link private) |
Also: record in a clean browser profile (no bookmarks bar logos, no personal tabs), and keep any YouTube auto-added music off. Not done yet: no video exists.

## D. Install link: what the judge sees, and Terms of Service (task 6, Forge docs read 2026-12-10)
- Docs: https://developer.atlassian.com/platform/forge/distribute-your-apps/ . Steps: deploy to production, Distribution > Edit, choose **Sharing** or **Sharing within organization**, "fill in the app details", save, copy the link. The page lists **no Terms of Service requirement**; it says nothing about a ToS value being mandatory for Sharing.
- Console evidence (read only, nothing changed): Distribution status is already **"Sharing with anyone"**, the installation link exists, **Terms of Service shows "Not provided"**, Privacy policy and customer support contact are filled, "Shares personal data: No". So the platform let the app be set to Sharing and produced a link with ToS empty. **Finding: a Terms of Service value is not required for Sharing with an installation link.** Whether it is required for a Marketplace listing is a separate rule and not checked here (no Marketplace). No legal text was written or invented.
- A judge who opens the link sees an **installation screen** (docs: "an installation screen appears ... displays information about your app, including the permissions your app is requesting"), then chooses a site and Atlassian app. They must be an **admin of that site** (docs). "Sharing" means any Atlassian user with the link may open it; "Sharing within organization" would block judges (do not use). The app installs on Jira (required) and can be connected to Confluence (optional); tell judges to connect both. The consent screen lists the seven scopes (Jira work read/write, JSM request read, app storage, Confluence space/page read, page write) and the egress host immi.homeaffairs.gov.au.
- Not verified (needs a second site, owner step): the exact wording and layout of the install screen as a judge sees it. Test once from a different Atlassian account/site; do not use pvenkat unless you decide to.

## E. Fields on the Devpost "Enter a Submission" form (read 2026-12-10, draft 1343507)
| # | Field | Status | Owner still must |
|---|---|---|---|
| F1 | Project name (60), elevator pitch (200) | DRAFTED (placeholders "(draft)" are saved in the draft) | overwrite the placeholders |
| F2 | Thumbnail (3:2, 5 MB), gallery images (optional) | OPEN | make 1 thumbnail; blur nothing personal; use the SAMPLE DATA Desk screenshot |
| F3 | About the project (story, Markdown) | DRAFTED | edit and paste |
| F4 | Built with tags | DRAFTED | paste (Forge, Forge UI Kit, Rovo, Rovo MCP, Jira Service Management, Jira, Confluence, Node.js, Claude Code) |
| F5 | Try it out links | OPEN | optional; do not put the install link anywhere public except where Devpost needs it |
| F6 | **Demo video URL** (YouTube, public) | OPEN | after B3 |
| F7 | Submitter type, country, province (N/A), organization (N/A if none), start date, new vs existing | OWNER | answer truthfully (start date; "New") |
| F8 | **Install link URL** (required) | OWNER | B1 |
| F9 | Testing instructions or credentials (optional) | DRAFTED | paste B2; contact line only, no credentials; no invitations to the demo site |
| F10 | **AI tools used** | DRAFTED | `DEVPOST_FIELDS_DRAFT.md` (Claude Code, honest split of who decided what); edit |
| F11 | **Experience building with Forge** | DRAFTED | `DEVPOST_FIELDS_DRAFT.md`; edit in your own words |
| F12 | App ID | DONE | B9 |
| F13 | How the project meets the main technology requirement; Category and why | DRAFTED | B6, A2 |
| F14 | **Bonus Prize** dropdown | DRAFTED | choose "Best Agents - Rovo/Assignable agents" (recommended) |
| F15 | Marketplace bonus URL | N/A | leave empty (no Marketplace listing) |
| F16 | Hackathon helped skills; likelihood to use again | OWNER | your own answers |
| F17 | Three eligibility checkboxes; final agreement; Submit | OWNER | tick and submit yourself (not done by Claude) |

## F. Summary: what the owner must do (in order)
1. Copy the install link into `docs/submission/INSTALL_LINK.md` and the Devpost field (B1/F8). 2. Fill `CONTACT_EMAIL` in the judge guide (B2). 3. Test the link on a second site as a different admin (section D). 4. Record the video under 5 min, no music, no logos, public on YouTube (B3, B4, section C). 5. Decide the bonus (B7). 6. Answer the personal fields (A8, A9, F7, F16, F17). 7. Overwrite the placeholder name and pitch (F1). 8. Submit before 2026-12-22 12:00 PT.
Open decisions: ToS left "Not provided" (not required for Sharing; your call). Production MCP proof passed on 2026-12-10; MCP stays a one-paragraph extra because the bonus entry is Best Agents. Submit date moved to 2026-12-14 (`REMAINING_PLAN.md`); the 2026-12-22 deadline is the buffer.
