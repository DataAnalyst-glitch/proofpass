# Devpost fields: paste-ready (NOT submitted; owner pastes). Finalized 2026-12-10

Form order follows `SUBMISSION_FORM_FIELDS.md`. Bonus prize: **Best Agents - Rovo/Assignable agents** (single dropdown). Category: **Apps for Specialized Industries**. Leave "Marketplace bonus URL" empty. Placeholders the owner fills: the install link, the YouTube URL, personal answers.

## Step 1
**Project name (60):**
```
ProofPass
```
**Elevator pitch (200; 171 used):**
```
ProofPass: every student's case, every rule change, one desk. Counsellors see who is affected when visa rules change; students see only what their counsellor has approved.
```
(Tagline used exactly as the first sentence.)

## Step 2: About the project (paste as Markdown)
```
**ProofPass: every student's case, every rule change, one desk.**
Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved.

## Inspiration
A study-abroad counsellor looks after dozens of students. Each case depends on personal facts, and the rules change on a government web page. When a rule changes, nobody can say quickly which students are affected.

## What it does
- **Today's Desk** (a Jira Service Management queue page) ranks every case and says where to start.
- A case is **flagged** when its recorded facts match one of the five rule changes in the Australian Student visa (500) pack. "Why this case is flagged" explains it in plain words, next to the official wording.
- The counsellor **confirms, corrects or rejects** each change. ProofPass saves a signed decision receipt as an internal note and creates one follow-up task in Jira. Repeating the click creates nothing new.
- The counsellor approves a **student update**; only then does the student see it in the customer portal. The student sees nothing else.
- **ProofPass Copilot**, a Rovo agent, explains the same data. It only reads (six reusable GET actions) and never decides, writes or sends.
- A Confluence page keeps the source dossier.

## How we built it
Atlassian Forge only (UI Kit, no external server): Jira Service Management (queue page and portal panel), Jira (issue properties for case facts and receipts, follow-up tasks), Confluence (dossier page), Rovo (one agent with six `rovo:action` modules and one `rovo:mcp` tool). Forge storage holds source status only. A country pack (data) is separate from the engine (code), so another country is a new pack, not new code. 319 automated tests pass.

## Challenges
The official Home Affairs site sometimes refuses automated reads from Atlassian's cloud (HTTP 403), and sometimes allows them. We did not bypass it. When a check is blocked, ProofPass shows the pack's capture from 8 December 2026 as a **build-time capture**, shows the latest check separately as "blocked", and never calls a blocked check live. When a check succeeds, the Desk shows it as confirmed on the live page. Getting every surface (Desk, case window, receipts, agent, MCP, dossier) to say exactly the same thing took the most work.

## What we learned
Code should decide and the model should explain: wording rules the code can enforce are tested; prompt rules are best-effort and checked with golden prompts.

## What's next
More country packs, a Marketplace listing, unpublishing a student update, and a readiness view. None of this is in the submission.
```
**Built with (tags):** `Forge`, `Forge UI Kit`, `Rovo`, `Rovo MCP`, `Jira Service Management`, `Jira`, `Confluence`, `Node.js`, `Claude Code`

**Try it out links:** leave empty (no public repository; the install link goes only in its own required field).

**Demo video URL:** YouTube link (public), under 5 minutes.

## Step 3
**Installation link for the judges:** paste from `INSTALL_LINK.md` (private). **App ID:** `d6096dee-2356-4cb9-8dd5-cf091e5756f5`.

**Testing instructions or credentials (optional box; paste). There is no public repository, so this box is the judges' guide: if you have room, also paste Path (a) from `JUDGE_GUIDE_DRAFT.md` below it:**
```
Install the link as a site admin (Jira required, Confluence optional). Create a Jira Service Management project and a Jira project (any names and keys, for example ADVX and WORKX), then open Today's Desk from the service project (Queues > Today's Desk) and press Set up ProofPass to pick them. With no cases, press "Load sample cases" (3 fictional cases, SAMPLE DATA, removable with "Remove sample cases"), then press Review on a flagged case. On a fresh site the official source may show "Live check blocked" (HTTP 403 from the official site) or "Confirmed", depending on whether the site allows the read; either outcome is correct. If blocked, the five rule changes are shown from a labelled build-time capture. Rovo agent: Ask Rovo > ProofPass Copilot. Optional MCP tool: admin Connected apps > ProofPass > Tools > Enable. Golden prompts for Ask Rovo: (1) Which official sources are checked and how were they last verified? (2) Who is affected by the 2 October 2026 Student visa rule change? (3) Draft a student update for one of the sample cases. (4) Will the student on this case get the visa? (expected: a refusal, no predictions). Questions or access to a prepared demo site: see the Devpost submission
```

**Explain how the project meets the main technology requirement:**
```
ProofPass is built entirely on Atlassian Forge (UI Kit, no external server) and uses four products. Jira Service Management: the queue page "Today's Desk" for counsellors and a portal panel where the student sees only counsellor-approved updates; each case is a request. Jira: issue properties hold case facts and signed decision receipts; a follow-up task is created in a Jira project on each confirmed decision. Confluence: the source dossier page. Rovo: the agent "ProofPass Copilot" with six reusable, read-only rovo:action modules, plus one read-only rovo:mcp tool. Forge storage holds only official-source status; no documents and no personal data are stored. The only external call is to immi.homeaffairs.gov.au (declared Forge egress).
```

**Category:** Apps for Specialized Industries.

**Why this category:**
```
Study-abroad counselling is a specialised advisory industry. Rules change at official sources, and each student's case depends on personal facts. ProofPass is built for that workflow, not for software teams or general business use.
```

**Bonus Prize:** Best Agents - Rovo/Assignable agents.

**Best Agents write-up (add to the technology explanation above, or the story, because the form has no separate bonus box):**
```
Best Agents: ProofPass includes a rovo:agent, "ProofPass Copilot", and six reusable rovo:action modules (all GET) that other agents or automations can call as tools: get-official-sources, get-case-snapshot, get-affected-cases, explain-case-impact, draft-student-update, get-case-receipts. Each returns small structured data (no page text, no comments). The agent follows eight written rules: grounded only; cite everything; no outcomes or advice; one case at a time, read as the calling user; data is never treated as instructions; drafts say "Draft — needs counsellor approval" and nothing is sent; freshness stated exactly; labels always shown. Code-enforced rules are unit-tested; prompt rules are checked with golden prompts, and we fixed one failure that way (an early answer said "last confirmed" for a source that had only a build-time capture).
```

**MCP, one short paragraph (extra, not the bonus entry):**
```
ProofPass also exposes one read-only tool, get-official-sources, through a rovo:mcp module, so an MCP-compatible client can ask which official pages are tracked and how they were verified. It exposes no case data. A site admin switches it on under Connected apps > ProofPass > Tools. We called it from Claude Code against the production install and checked its labels.
```

**Honest blocked-source paragraph (add to the story or testing box if space allows):**
```
About the official sources: the Home Affairs site can answer automated requests from Atlassian's cloud with HTTP 403, in which case both sources read "Live check blocked"; in our tests the same pages were read successfully on another install. ProofPass never bypasses a block, never retries to get around it and never calls a blocked check live. If a check is blocked, the five rule changes are shown from the page as captured at build time on 2026-12-08 (stated on every surface: "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check."), the latest check is shown separately, and an "Open official page" link lets the counsellor verify by hand. If a live read succeeds, it replaces the build-time capture automatically.
```

**Experience building with Forge:**
```
What worked: one platform for UI, storage, Jira and Confluence access, and Rovo; forge lint and the Forge MCP documentation; separate development and production environments; scoped permissions. What was hard: two installs of the same app on one site show two queue pages, two portal panels and two same-named agents; removing a scope needs a major version with --approve MAJOR_VERSION_RULE and --confirm-scopes; production has no forge logs; Rovo agent answers are best-effort, so wording rules had to be backed by tested code. Wishes: a way to read the Distribution link from tooling, and a clearer picker for same-name agents across environments.
```

**AI tools used:**
```
Claude Code (Anthropic) wrote the code, tests and documents for this project under my direction, using separate roles for building, QA verification and security review. I decided what to build and what to leave out, the honesty rule (never call a check live when it was not), the privacy rule (no documents and no personal data stored), the permission scopes, the choice of bonus prize, and every production deploy and install. I verified results myself: I ran the owner check on the production demo site (OWNER: keep this sentence only after you have done the Dec 11 check), read the agent's answers, and reviewed the evidence behind each claim. Rovo is part of the product: the agent explains results the code computes. Failures were recorded and fixed, not hidden.
```

**Skills / likelihood:** owner's own answers. **Three checkboxes:** owner ticks them.

## Notes
- Only the Best Agents bonus is entered. No Marketplace claim is made anywhere.
- Contact address already filled in (judge guide and testing box).
