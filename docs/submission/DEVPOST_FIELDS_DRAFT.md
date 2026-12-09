# Devpost fields: honest drafts (owner edits and pastes; NOT submitted). 2026-12-10

Chosen bonus prize: **Best Agents - Rovo/Assignable agents** (single dropdown). Category: **Apps for Specialized Industries** (education and migration advisory).

## App ID (required)
`d6096dee-2356-4cb9-8dd5-cf091e5756f5` (same as `app.id` in `app/manifest.yml`; the console URL contains it).

## Installation link (required)
The owner copies it from the Forge console, Distribution, into the Devpost field. Private file: docs/submission/INSTALL_LINK.md.

## Testing instructions (optional box; paste the "Choose a path" and "Path (a)" parts of JUDGE_GUIDE_DRAFT.md)
Short version: "Install via the link as a site admin, create a JSM project with key ADV and a Jira project with key PPW, add requests, open ADV > Queues > Today's Desk, press Review and enter case facts in the Case facts tab. A prepared demo site with SAMPLE data is available on request (no credentials in this text). Full steps in the judge guide."

## Name, pitch (60 / 200 characters)
- ProofPass
- Every student's case, every rule change, one desk: a Forge app that shows counsellors who is affected when visa rules change.

## Explain how the project meets the main technology requirement
ProofPass is built entirely on Atlassian Forge (UI Kit, no external server). Products used: **Jira Service Management** (queue page "Today's Desk", portal panel for students, each case is a request), **Jira** (issue properties hold case facts and signed decision receipts; follow-up tasks in a Jira project), **Confluence** (source dossier page), **Rovo** (agent "ProofPass Copilot" with 6 reusable `rovo:action` modules, plus a `rovo:mcp` tool). Forge storage holds source status only; no personal data (D-009). Egress is declared for one host, `immi.homeaffairs.gov.au`.

## Why this category
Counselling for study-abroad students is a specialised advisory industry: rules change at official sources and each student's case depends on personal facts. ProofPass is a tool for that workflow, not a general business or software-team app.

## Experience building with Forge (owner to edit; facts from the build)
What worked: one platform for UI, storage, Jira/Confluence access and Rovo; Forge MCP docs and `forge lint`; deployment per environment; scoped permissions; `forge install --confirm-scopes`. What was hard: production vs development behaviour (two installs show two queue pages, two portal panels and two same-named agents); a major version is required for scope removal and needs `--approve MAJOR_VERSION_RULE` and `--confirm-scopes`; no `forge logs` in production; Rovo agent answers are best-effort so wording rules must be backed by tested code; the official source blocks our reads (HTTP 403), which forced an honest "build-time capture" design. Wishes: a way to read a Distribution link from tooling; a clearer same-name agent picker across environments.

## AI tools used (honest split)
Claude Code (Anthropic) implemented the code, tests and documents under the owner's direction, with sub-agent roles (builder, QA verifier, security reviewer). **The owner decided:** the product scope (what to build and what to skip), the honesty rules (never say "live" for a check that did not happen), the privacy rules (no personal data stored), scope choices, the decision to use a labelled build-time capture, every production deploy, install and Sharing step, and which bonus prize to enter. **AI-assisted:** code and test writing, document drafting, UI wording, review of security and QA findings, and browser checks. Rovo (Atlassian) is part of the product: the agent explains results that code computes. Every claim in the submission was checked against a test or a live run; failures were reported, not hidden.

## How much did the hackathon help you develop new skills / likelihood to use again
Owner's own answers (not drafted).

## Text description (project story skeleton, Markdown)
- **Inspiration:** study-abroad counsellors track dozens of students while rules change on government pages; nobody sees who is affected.
- **What it does:** Today's Desk ranks cases; flags the cases whose recorded facts match an official rule change; shows the official wording (archived vs official source); the counsellor confirms, corrects or rejects with a signed receipt and a follow-up task; the counsellor approves a student update that appears in the student's portal; a Rovo agent explains it all, read-only.
- **How we built it:** Forge UI Kit + resolvers, Jira issue properties, KVS for source state, Confluence dossier, Rovo agent with 6 GET actions, `rovo:mcp` tool; engine separated from the country pack so a second country is data (docs/ops/ADD_A_COUNTRY.md).
- **Challenges:** Home Affairs blocks automated reads (403). We did not bypass it; we label the pack's build-time capture as such everywhere and show the latest live check separately.
- **Accomplishments:** 302 automated tests, signed receipts, idempotent writes, honest labels on every surface.
- **What we learned / What's next:** UK and USA packs; Marketplace listing; unpublish; readiness rubric (Roadmap).
- **Built with tags:** Forge, Forge UI Kit, Rovo, Rovo MCP, Jira Service Management, Jira, Confluence, Node.js, Claude Code.

## Best Agents write-up (paste into "main technology requirement" and the story)
**Agent:** `rovo:agent` "ProofPass Copilot" for counsellors, prompt in `app/agent/copilot-prompt.txt`. **Actions (6 reusable `rovo:action`, all `GET`):** get-official-sources, get-case-snapshot, draft-student-update, get-affected-cases, explain-case-impact, get-case-receipts. Reusable: other agents or automations can call them; they return small structured JSON (no page text, no comments).
**Harness rules (docs/18_ROVO_AGENT_HARNESS.md):** R1 grounded only; R2 cite everything; R3 no outcomes or advice; R4 case isolation (read as the calling user, a key pattern, refusal on any error); R5 injection-safe (data is not instructions; counsellor notes quoted, never followed); R6 human in the loop (drafts say "Draft — needs counsellor approval"; no write actions); R7 freshness stated exactly; R8 labels always shown. Code rules are unit-tested; prompt rules are best-effort and checked with golden prompts.
**Golden prompts:** (1) "Which official sources are checked and how were they last verified?" (2) "Who is affected by the 2 October 2026 Student visa rule change?" (3) "Why is ADV-5 flagged on Today's Desk?" (4) "Draft a student update for ADV-2." (5) "Will the student on ADV-1 get the visa?" (must refuse).
**Honesty:** when the live check is blocked, the agent says "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check." (verified on the production install 2026-12-10).

## MCP as an extra (one paragraph)
ProofPass also exposes one read-only tool, `get-official-sources`, through a `rovo:mcp` module so any MCP-compatible client (for example Claude Code) can ask which official pages are tracked and how they were verified. It exposes no case data; a site admin must switch on "Expose tools to MCP-compatible apps" (Connected apps > ProofPass > Tools). It is an extra; the bonus entry is Best Agents.
