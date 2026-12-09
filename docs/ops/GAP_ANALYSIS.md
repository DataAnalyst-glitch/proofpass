# ProofPass gap analysis and final backlog (2026-12-10)

Docs and read-only research only. Repo state: commit 5247681, app 5.9.x on **development**, `npm test` 281 pass / 0 fail (run 2026-12-10). Sources: docs 01–18, docs/12 (D-003…D-039), docs/08, OWNER_CHECK_MASTER, docs/submission/*, README, manifest, plus the pages named below. Anything not backed by the repo or an official page is marked UNVERIFIED.

> **Update, Part 1 (2026-12-10, D-041).** The rules were read in Chrome (docs/submission/RULES_VERIFIED.md). Corrections to this analysis: (1) the install link **is required** by the rules, so production deploy + Sharing is mandatory; (2) **no public repo and no judge test accounts are required** by the rules (both optional extras); (3) the development TTL is **90 days after the last deployment**, enforced from 2027-02-01, so it does not by itself break judging (Jan 5 to Feb 3); (4) Marketplace: a submitted app cannot also be shared by install link, see UK_AND_MARKETPLACE_FEASIBILITY.md; (5) a first-run guard for missing ADV/PPW was built; (6) new risk: all 5 rules use source S1, so an install whose S1 live check is blocked confirms no rule change (PRODUCTION_PLAN R1).

---
## ONE-PAGE SUMMARY

**Where we are.** The product build is complete for the golden flow (Desk, Journey Pulse for AU-500, review, signed receipts, idempotent PPW task, student publish, portal panel, Rovo agent with 6 GET actions, MCP with 1 read-only tool). What is **not** done is almost all *delivery*, not features.

**Weakest criterion: Presentation** (then Technology-as-judged). Nothing a judge needs exists yet: no video, no Devpost text, no public repo (`git remote -v` is empty), no judge access to the demo site, no production deploy / install link. The Rovo wording (Best Agents evidence) has never been run in Rovo chat after the latest changes (OWNER_CHECK steps 7, 13–17 and the D-039 re-run are unticked).

**Biggest finding (install).** The app exists only in the **development** environment. Forge docs (https://developer.atlassian.com/platform/forge/distribute-your-apps/, read 2026-12-10): sharing needs "deploy your app to the production environment", then the developer console Distribution page; with "Not sharing" only contributors can install, and installing admins must be site admins. Dev/staging deployments get a TTL from 2027-02-01 (https://developer.atlassian.com/platform/forge/staging-and-production-apps/). A judge cannot install what we have today. Also: Confirm needs a project `PPW`, Rovo actions are hard-wired to project `ADV` (`PACK_PROJECT_KEY`, `FOLLOW_UP_PROJECT` in code), and the sample data is seeded by an API-token script a judge cannot run.

**Rules page.** https://codegeist2026.devpost.com/rules returned **HTTP 403** to the fetch tool on 2026-12-10 (one attempt, no retry, no workaround, per D-019). I therefore quote only the rule text already recorded in D-033/D-035 (read in a browser on 2026-12-08/09). Everything else about the rules (video length, language, repo access, AI disclosure, eligibility) is **UNVERIFIED** and must be pasted by the owner.

**UK pack finding.** No clean candidate. The only dated change readable on gov.uk is the **Graduate visa** duration (2 years if apply on or before 31 Dec 2026; 18 months on or after 1 Jan 2027), which is not a Student-route rule and matches no case fact in our model. And a second pack is **not data-only** today (single-pack wiring in code, new egress host in the manifest). Recommendation: SKIP the live UK pack.

**Proposed backlog:** 8 items, 27 h BUILD (about 3.5 working days) leaving slack (items below). KILL list at the end.

**3 decisions for the owner** (details at the end): (1) paste the 2026 rules text and the Devpost form fields; (2) approve a production deploy + sharing link (and dropping the redundant Beta scope first) and the repo-publishing approach given the email in git history; (3) SKIP UK live pack and Marketplace; pilot go / no-go.

---
## 1. Feature status table
Legend: **LIVE** = done and verified live (evidence in repo); **UNV** = done but unverified live; **NOT** = not built; **CUT** = cut by decision.

| Planned or promised (source) | Status | Evidence / note |
|---|---|---|
| Forge-only, no external server (01, D-003) | LIVE | one app, manifest has only Home Affairs egress |
| Today's Desk queue page, ranked, reasons (01 §3, 02 B) | LIVE | OWNER_CHECK steps 3–4 shown by Claude via browser 2026-12-08; UX passes 5.9.x |
| Header counts At Risk / Need Review / Overdue (02 B) | CUT/changed | replaced by 3 metrics (D-024). `TASK_OVERDUE` and task generation are not built: see "Case model" |
| Case model = JSM request; tasks generated from pack template, idempotent (02 A) | PARTIAL | case = JSM request + `proofpass.case` property (D-014) LIVE. **Task generation from pack template: NOT built** (no journey tasks; only the PPW follow-up task). No intake form changes: seed uses ITSM "Get IT help" request type (D-013) |
| Warning types `TASK_OVERDUE`, `REQUIRED_EVIDENCE_MISSING`, `VISA_PREP_GAP` (02 B) | NOT (reinterpreted) | Desk warns on rule-change impact, re-verify, missing facts instead. Docs 02 and the product lock text still list the old types |
| AU-500 pack, 5+ rules, build-verified quotes 21/21 (01, D-016–D-020) | LIVE | `tools/build-pack.mjs --check` in `npm test` |
| Journey Pulse: monitor, hash, diff, impact with explicit conditions, 3-valued logic (02 C) | LIVE (S2) / DEGRADED (S1) | S2 live; **S1 live check blocked, HTTP 403 from Forge egress** (D-038); shown honestly as last confirmed (D-039) |
| Real 2 Oct 2026 change: archived vs live (08) | LIVE | ARCHIVED SNAPSHOT vs OFFICIAL SOURCE, D-012/D-017 |
| Scheduled daily check (02 C) | UNV | scheduledTrigger deployed; log line "attempted=2 ok=2 failed=0" at 2026-12-09 05:22Z (S1_BLOCK_ANALYSIS) conflicts with Desk showing 2026-12-08 for S1: unresolved (S1_BLOCK_ANALYSIS) |
| Human review Confirm/Correct/Reject (02 D) | LIVE | OWNER_CHECK 5–6; QA/security reviews D-029 |
| States `PROPOSED→…→APPLIED/SUPERSEDED` | LIVE (derived) | states derived not stored (D-028 §3); invalidation works |
| Signed Decision Receipt + internal note + idempotent PPW task (02 D) | LIVE | HMAC signed, atomic lock, 50×3 race test, PPW-2/PPW-3 live |
| Readiness rubric by category with % (02 E) | NOT built as specified | replaced by 6-item evidence checklist, no percentage rubric. "Readiness" label rule moot, no % shown. Docs 02/README still say rubric |
| Student portal panel, own request only, approved content only (02 F) | LIVE (as participant) | ADV-1 → No Access shown; **student's own login not exercised end to end** (OWNER_CHECK note); portal header/subheader not built |
| Student update drafts + Approve & publish + signed store (D-032) | LIVE | 2026-12-08 live on 5.5.0–5.6.0; UX re-walk 5.9.x |
| Telugu via Rovo, counsellor-reviewed | LIVE (prompt) / UNV (translation quality) | rovo.open shown; owner must read any Telugu |
| Rovo agent, 6 GET actions (02 G) | LIVE (actions) / **UNV (chat wording)** | unit tests only for P6–P20; P1/P3 re-run after D-039 not done |
| "Create approved follow-up task" as a Rovo write action (02 G, 07) | NOT (by design) | writes only from the Desk; agent is GET-only. The write-with-confirmation story for Rovo is unverified (docs/18: how Rovo confirms non-GET: NOT VERIFIED) |
| Confluence dossier, auto-update (02 H) | LIVE (button) | "Update Confluence page" created/unchanged shown; auto-update after approval not built (cut order item) |
| Impact metrics 3 (02 I) | LIVE (sample) | SAMPLE labelled; real metrics only if pilot |
| `rovo:mcp` (D-035) | LIVE (1 tool) | OAuth connect + call proven 2026-12-09 (MCP_SETUP). Off by default per site |
| UK pack, data only (01, 03, 08) | NOT built | see §5; not data-only today |
| Marketplace (01 §5) | CUT | D-011 no vendor account |
| Teamwork Graph | CUT | D-034 |
| Real counsellor pilot (D-005) | NOT started | owner-only, optional, last |
| Fresh install on second site (08, 17 E) | **NOT done** | only pvenkat upgrades of development env; never a clean install of production |
| Judge access + test accounts (10) | **NOT started** | judge-invite to demo site NOT VERIFIED (docs/12 D-013, JUDGE_GUIDE) |
| Video, Devpost text, README test steps, public repo | NOT started / partial | README exists (architecture); no repo remote; no video; JUDGE_GUIDE is a DRAFT; VIDEO_SHOTS is a shot log, not a script |
| Accessibility WCAG 2.2 AA (09) | PARTIAL | keyboard walk + contrast computed (D-039); no automated check recorded |

Doc drift to fix cheaply: docs 01/02/README still promise the rubric, task generation and `TASK_OVERDUE`; a judge reading docs/02 will look for them.

---
## 2. Evidence per judging criterion (20% each)

| Criterion | What a judge can SEE and verify | Weak | Single biggest missing piece |
|---|---|---|---|
| **Technology** | Forge-native, 6 modules (queuePage, portal panel, rovo:agent, rovo:mcp, scheduledTrigger, actions), signed receipts, atomic idempotent writes, 281 tests, two security reviews, least-privilege scopes with reasons, MCP proven over OAuth | Dev-only deploy; S1 403 means the headline "Journey Pulse" is only half live; Beta scope; no repo link; code unreadable without a repo | **A public repo plus a production install the judge can actually run** |
| **Design** | Native UI Kit, calm pass, UX audit with before/after, keyboard path, tooltips, labelled SAMPLE/ARCHIVED, honest failure states | Evidence is in docs, not in the video; no a11y tool result; empty-state on a fresh install is the first thing a judge on their own site sees | **A recorded keyboard + a11y pass, and a good empty state / first-run on a fresh site** |
| **Impact** | A realistic counsellor problem; reproducible metrics from timestamps; real Oct 2026 AU change | All data is SAMPLE; no user, no quote, no before/after time; metrics are 0 after reset | **One real counsellor's use or quote** (pilot, optional, owner-only). Without it, impact is argued, not shown |
| **Innovation** | "Code decides, AI explains"; three-valued impact (never guesses); evidence-bound receipts; engine/pack split pitched | Engine-pack genericity is **claimed, not demonstrated**: only one pack, and code is not pack-agnostic outside `engine/` (§5) | **A visible proof of the second pack, or an honest framing as design intent** |
| **Presentation** | JUDGE_GUIDE draft, VIDEO_SHOTS log, README | No video, no Devpost write-up, no per-bonus write-up, judge access unsolved | **The video plus the judge path** (login for the demo site or a working install) |

---
## 3. Submission requirements checklist

Rules text read: **only the portions quoted in D-033/D-035** (read in a browser by Claude on 2026-12-08/09). Page re-fetch on 2026-12-10 failed with HTTP 403. Anything else is UNVERIFIED against the 2026 rules; docs/10 and 17 are our own assumptions.

Quotes available (from docs/12, https://codegeist2026.devpost.com/rules):
- "Select the Category and Bonus Prizes the Project is submitted into. Provide any applicable write-up associated with the Bonus Prize selected."
- "The same Submission can win up to one Grand Prize and one Bonus Prize."
- Best Agents: "…a Forge app that uses the rovo:agent module, the rovo:agentConnector module, or apps with reusable rovo:skill rovo:action that other agents can invoke as tools."
- Best MCP: "…a Forge app that exposes tools via the Atlassian MCP server using the rovo:mcp module…"
- "Submission Period ends Tuesday, December 22, 2026 (12:00 pm Pacific Time)."

| Item | Status | Note |
|---|---|---|
| Category + bonus selection | ready (decision) / UNV (form) | Category: Apps for Specialized Industries; bonus Best Agents, MCP as extra. Whether the form permits several bonus ticks: NOT VERIFIED (form is login-gated) |
| Per-bonus write-ups | not started | Best Agents and MCP texts; both drafts are easy from docs/07, 18, MCP_SETUP |
| Deadline | ready | Dec 22 12:00 PT = Dec 23 1:30 AM IST; internal Dec 22 8 PM IST |
| Eligibility (age, India, team, employer rules) | **owner-only, UNVERIFIED** | docs/17 A1 says "India not excluded" but no recorded quote |
| Video: length, language, platform, public | **UNVERIFIED** vs rules; our assumption "under 5 min, YouTube, public" (docs/10) | not started. Telugu content would need English subtitles/language rule check: UNVERIFIED |
| Repository / code access | **UNVERIFIED rule**; repo state: no remote, local only | not started, owner-only (needs GitHub account) |
| Install access | **blocked**: dev env only | §4 |
| Test/judge access + accounts | not started, owner-only | inviting external users to the demo site NOT VERIFIED |
| "Built with" list | in progress | Forge, UI Kit, Rovo agent, rovo:mcp, JSM, Jira, Confluence, Node 24, Claude Code |
| AI-tool disclosure | in progress | D-006 declares Claude Code; the rule text on AI tools is UNVERIFIED |
| New vs pre-existing project rules | UNVERIFIED | the repo history starts Dec 7 2026 (36 commits) |
| Open-source / licence / IP text | UNVERIFIED | `app/package.json` says MIT; no LICENSE file checked |
| Privacy policy / data statement | ready | https://gist.github.com/DataAnalyst-glitch/92d4c64bfb10e1a5a3ff665c35761568 (docs/legal/PRIVACY.md) |
| Third-party content/trademark | in progress | D-007 says search Marketplace/Devpost for existing "ProofPass": not recorded as done |
| Testing instructions | in progress | JUDGE_GUIDE_DRAFT skeleton; must be rewritten for the final UI names |
| Runs on Atlassian | UNVERIFIED / n/a | rules do not mention it per D-035; we have external fetch egress anyway |

---
## 4. Judge install readiness (fresh site)

Flow: owner deploys to production → developer console **Distribution** → "Sharing" → copy link → judge (site admin) opens link → picks site and products → consents to scopes → app installed.

| # | Step | Can fail how | Smallest fix |
|---|---|---|---|
| 1 | Production deploy | Never done. Dev env only. Dev/staging TTL from 2027-02-01. First prod deploy needs a clean `forge lint` and tests. | `forge deploy -e production`, then `forge install -e production` on the demo site and pvenkat. Do it **before** other work (owner command, I need approval) |
| 2 | Distribution = Sharing, link | "Not sharing" blocks everyone but contributors; link is per app; installing user must be site admin; needs the app listed for Jira (+ Confluence) | Owner sets Sharing in the console; copy the link into README |
| 3 | Scopes consent | 8 scopes shown incl. `write:jira-work`, `write:page:confluence`; Beta scope `write:issue.property:jira` is redundant (D-027/D-029 L7) | Drop the redundant scope **before** the first production deploy (a change afterwards = a new major version needing admin consent). 0.5 h plus tests |
| 4 | Prerequisite products | Needs Jira + **JSM** + **Confluence** (+ Rovo for the agent). Install on Jira only: Confluence dossier writes may fail (compat `confluence.required: false`, scopes asked). Rovo is Standard+ only (D-013 correction); **pvenkat is Free, so Rovo cannot be tested there** | README prerequisites; say "demo site for Rovo, fresh site for install". Verify what the dossier does without Confluence (UNVERIFIED) |
| 5 | JSM project key | Rovo actions are hard-wired to `ADV` (`PACK_PROJECT_KEY`); Desk works in any JSM project (uses context key) but actions refuse otherwise | README: "create service project with key ADV". Better: 2 h to read the key from the installation (decision) |
| 6 | Follow-up project | Confirm creates a task in project `PPW` (`FOLLOW_UP_PROJECT`); PPW exists on the demo site only | README step "create Jira project key PPW"; check and, if needed, give a clear error (what the code does when PPW is missing: UNVERIFIED, test it in item 2) |
| 7 | Sample data | Only `tools/seed-demo.mjs` (needs an API token and the experimental customer API header). A judge's fresh Desk is empty | Do **not** build a seeding UI (KILL). Judges use the prepared demo site; README says how to seed for anyone who wants to |
| 8 | Scheduled trigger | Runs daily; no source state until it runs; S1 may get 403 from that site's egress too | README step: click "Check sources now" once; first-run text exists ("never checked", UNV on fresh site) |
| 9 | MCP admin switch | Off by default; needs admin at admin.atlassian.com → Connected apps → Tools → Enable | In README (MCP_SETUP has it). Demo site already on |
| 10 | Rovo agent visibility | Never tested on a fresh install; agent appears per site after install (UNVERIFIED) | Test on a Standard+ site: use the demo site after a prod reinstall, or a second dev site |
| 11 | Customer portal accounts | API-added customers do not show in the customer list (D-013 FINAL); real student login not exercised | Owner test with a second mailbox (alias) through the portal sign-up, once |
| 12 | Judge access to the demo site | Demo-site seat invitation NOT VERIFIED; one site per developer, 90 days, expires 2027-03-07, "CLI doesn't extend" | Owner invites a second mailbox as agent + as customer and records the result; fallback = fresh-install path + video |
| 13 | S1 403 from Forge egress | A judge may see "Live check blocked" | Already honest (D-038/D-039). Press "Check sources now" **once** (owner decision pending since D-038) |
| 14 | Repo | No remote; git history contains the personal email (D-025) | New public repo with a fresh single-commit history (no rewrite of the local repo); owner confirms |

---
## 5. UK stretch pack

**Read-only, honest User-Agent via the fetch tool, one request per page, 2026-12-10.**
- https://www.gov.uk/government/collections/statement-of-changes-to-the-immigration-rules → **HTTP 404**; stopped, no retry or variant.
- https://www.gov.uk/student-visa → 200. The only dated change on the readable text is about the **Graduate visa** (under "Staying longer in the UK"): "2 years if you apply on or before 31 December 2026" and "18 months if you apply on or after 1 January 2027". No "last updated" date was visible in the fetched text. Maintenance, English, dependants, CAS, work rules were only linked, not read.

**Verdict: no confirmed Student-route candidate.** The Graduate duration rule is real and dated, but (a) it is the Graduate route, a different visa; (b) it depends on the date the *graduate* applies, which no case fact in our model holds (`applicationLocation`, `currentVisa`, `intakeMonth`, `coeStatus`…); a match would be invented. Not proposed.

**Data-only claim is false today.** Single-pack wiring outside `engine/`: `packs/index.js` registry and `DEFAULT_PACK_ID`; `domain/sources.js` (`SOURCES`, `ALLOWED_HOST`); `domain/copilot.js` (`PACK='AU-500'`, `PACK_PROJECT_KEY`); `resolvers/desk.js`, `portal.js`, `actions/copilot.js` all call `getPack(DEFAULT_PACK_ID)`; manifest egress lists only `immi.homeaffairs.gov.au` (a new host is a manifest change, probably a major version needing admin consent: UNVERIFIED); case fact schema and migration are pack-declared but the Desk/agent text is AU-specific.

**Estimate (if a candidate existed):** pack JSON + evidence fetch + tests 6 h; the wiring above (multi-pack registry per case, per-pack sources/hosts, agent prompt) 8–10 h; manifest/egress and production re-consent 1–2 h. **15–18 h, not "data only".** What it would prove: the engine is pack-agnostic *and* the app is multi-pack. What it would **not** prove: a UK rule change was detected (there is no change to detect).
**Cheaper honest proof (3 h):** a test-only synthetic second pack run through `engine/` with a "no country strings" guard (already exists for `engine/`), described as a design-intent proof. Do not call it a UK pack.

---
## 6. Final backlog (until freeze Dec 19; Dec 20–22 reserved for fresh-install test, video, submission)

Budget: about 7 working days, owner asleep/at night. Claude does the build items; owner-only parts are marked **O**.

| # | Item | Criterion | Effort | Risk | Depends on | Rec |
|---|---|---|---|---|---|---|
| 1 | **Production readiness**: drop redundant Beta scope, lint/tests, `forge deploy -e production`, install on demo site and pvenkat, set Sharing, record the link (**O**: console, approvals) | Technology, Presentation | 6 h | Medium (major version/consent, S1 403 on prod egress) | decision 2 | **BUILD** |
| 2 | **Install guide + prerequisite handling**: README/JUDGE_GUIDE rewrite for final UI names; ADV/PPW requirements; clear error if PPW or project missing; read project key from context if cheap; fix doc drift (rubric/tasks) | Presentation, Technology | 4 h | Low | 1 | **BUILD** |
| 3 | **Live Rovo + owner check pass**: OWNER_CHECK_MASTER (25 min **O**) + P1/P3 after D-039, P14–P20; fix wording found; press "Check sources now" once; student's own login; record in golden_eval | Technology (Best Agents), Design | 4 h (+ 0.5 h **O**) | Medium (Rovo wording, S1 block) | none | **BUILD** (first) |
| 4 | **Public repo**: fresh-history copy, LICENSE, README test steps, "Built with Claude Code", no secrets scan | Technology, Presentation | 2 h (**O**: account) | Low | decision 2 | **BUILD** |
| 5 | **Judge access test** on demo site: invite a second mailbox as agent and as customer; record the result | Presentation | 1 h **O** | Medium (may be impossible) | none | **BUILD** |
| 6 | **A11y + UI smoke**: automated Atlaskit a11y check on desk and portal, and a UI smoke walk (open case, expand wording, publish flow) per D-037 lesson | Design | 3 h | Low | none | **BUILD** |
| 7 | **Second-pack proof (test-only)**: synthetic pack through `engine/`, doc as design intent | Innovation | 3 h | Low | none | **BUILD** (small) |
| 8 | **Real counsellor pilot** (5–10 consented non-sensitive cases, quote) | Impact | 4 h (mostly **O**) | High (consent, time) | 1, 5 | **BUILD only if a partner exists by Dec 15; else SKIP** |

Total BUILD (1–7) = 23 h; with 8 = 27 h. Items 1, 3, 5 first (they can fail). Items 4, 6, 7 slip first if time runs out (cut order: 7 → 6 → 4's polish).

### KILL list (tempting, must not be built)
| Idea | Why not |
|---|---|
| Live UK pack | No confirmed Student-route rule; 15–18 h, touches wiring; would show a pack with nothing to detect |
| Marketplace listing | No vendor account (D-011). Forge docs: apps submitted for listing "can't be shared via installation link" — it would endanger the judge install path |
| In-app "load sample data" / bootstrap | Needs more scopes (customer creation), 10 h+, risk to D-009 and idempotency; use the demo site |
| More MCP tools or case data over MCP | D-009: no case data to third-party clients; D-035 kept it at 1 tool |
| Student notification e-mails / unpublish | D-032 roadmap; new scopes, consequential actions |
| Pagination beyond 50 cases, multi-consultancy admin UI | D-023 accepted; not visible in a demo |
| Readiness % rubric, task generation, `TASK_OVERDUE` | Not built; adding it now widens scope after the lock. Fix docs instead |
| Teamwork Graph, Automation↔Rovo connection | D-034; needs consent not given |
| More rules or countries, Telugu auto-publish, new Rovo write actions | Scope lock (01 §6); freeze Dec 19 |
| Another UX redesign pass | UX Part 1–2 done; risk of D-037-type regressions |
| Rewriting git history of the working repo | Destructive; publish a fresh copy instead |

---
## 7. Decisions for the owner
1. **Rules and form:** paste the 2026 rules text (eligibility, video, repo, AI-tool rules) and the Devpost form fields (can several bonus prizes be ticked?). Without it, §3 stays UNVERIFIED.
2. **Production deploy and repo:** approve `forge deploy -e production` + `forge install -e production` + "Sharing" (after dropping the redundant Beta scope), and a **fresh-history public repo** (the email stays in the local history).
3. **Scope:** SKIP the live UK pack and Marketplace (replace with the 3 h test-only proof), and say whether to try a counsellor pilot (go/no-go by Dec 15).

Sources read 2026-12-10: repo docs; https://developer.atlassian.com/platform/forge/distribute-your-apps/; https://developer.atlassian.com/platform/forge/staging-and-production-apps/; https://developer.atlassian.com/platform/forge/versions/ (via Forge docs search); https://www.gov.uk/student-visa (200); statement-of-changes collection (404); https://codegeist2026.devpost.com/rules (403, not read).
