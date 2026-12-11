# ProofPass: every student's case, every rule change, one desk.

**Category:** Apps for Specialized Industries (Codegeist 2026) · **Repo:** this repository

Devpost: [link](LINK_TO_ADD)  Video: [link](LINK_TO_ADD)

A Forge app for study-abroad counsellors working in Jira Service Management. When an official student-visa rule changes, ProofPass shows which students' cases are affected and why, records the counsellor's decision, and publishes only counsellor-approved updates to the student.

![ProofPass architecture](docs/submission/ProofPass_architecture.png)

## 60-second check
The install link is in the Devpost testing instructions, not in this repository. All demo data is SAMPLE DATA. Full path: [docs/submission/JUDGE_GUIDE.md](docs/submission/JUDGE_GUIDE.md).
1. Install on a fresh Jira site as admin, create a Jira Service Management project (key `ADV`) and a Jira project (key `PPW`).
2. Open the service project > Queues > **Today's Desk** > **Set up ProofPass**. Keep the default keys `ADV` and `PPW` and save.
3. Press **Load sample cases** (creates 3 fictional cases, [app/src/resolvers/sample-core.js](app/src/resolvers/sample-core.js)).
4. Read **Today's Desk**: the Start here card names the most urgent case, and each row says why it is ranked.
5. **Review** the top flagged case, read the official wording, **Confirm**, and see the receipt comment and follow-up task.

## Atlassian features used
| Feature | What ProofPass uses it for | Why this choice | Evidence |
|---|---|---|---|
| Forge | The whole app; no external server | Runs inside the customer's site, no separate hosting or login | [app/manifest.yml](app/manifest.yml) |
| Jira Service Management queue page | Today's Desk | The counsellor's daily work queue already lives here | [app/src/frontend/desk.jsx](app/src/frontend/desk.jsx) |
| Customer portal request panel | "Updates from your counsellor" for the student | Students already use the portal; they see only approved updates | [app/src/frontend/portal.jsx](app/src/frontend/portal.jsx) |
| Rovo agent, 6 read-only actions (`GET`) + 2 confirm-first write actions (`CREATE`) | ProofPass Copilot finds cases, explains a flag, prepares a draft or a follow-up task after the counsellor says yes | Natural-language access with no ability to write or decide | [app/agent/copilot-prompt.txt](app/agent/copilot-prompt.txt), [app/src/actions/](app/src/actions/) |
| Rovo MCP tool | `get-official-sources`: source freshness, read-only | Lets other tools ask the same honest status | [docs/mcp/MCP_SETUP.md](docs/mcp/MCP_SETUP.md) |
| Scheduled trigger (daily) | Checks the official sources | Same code path as the manual check | [app/src/resolvers/live-check.js](app/src/resolvers/live-check.js) |
| Forge fetch, one host | Reads `immi.homeaffairs.gov.au` only | Narrowest possible egress | `remotes:` in [app/manifest.yml](app/manifest.yml) |
| Jira issue properties | Case facts and decision receipts | Personal case data stays in the customer's own Jira | [app/src/domain/receipts.js](app/src/domain/receipts.js) |
| Confluence page | Source dossier written on request | Shareable record for the team | [app/src/domain/dossier.js](app/src/domain/dossier.js) |

## Why it fits the theme
- **Build with context:** each flag combines the case's recorded facts, the official wording of the rule, and the source's freshness, so the counsellor sees why, not just that.
- **Ship with confidence:** a human approves every consequential step; each decision leaves a receipt; labels stay honest (blocked checks, build-time captures and SAMPLE DATA are all marked).

## The main flow
1. A rule change is detected from the official source ([app/packs/au-500.json](app/packs/au-500.json), [engine](app/src/engine/changes.js)).
2. Affected cases are flagged on Today's Desk with the reason ([app/src/engine/impact.js](app/src/engine/impact.js)).
3. The counsellor reviews the official wording and confirms, corrects or rejects ([app/src/resolvers/review-core.js](app/src/resolvers/review-core.js)).
4. A Decision Receipt is saved as an internal comment and one follow-up task is created.
5. The counsellor approves a student update, previewed in English or Simple English ([app/src/resolvers/student-core.js](app/src/resolvers/student-core.js)).
6. The portal panel shows the approved update to that student only.

Optional: the counsellor records which Group of Eight universities a student is considering or has applied to ([app/src/engine/universities.js](app/src/engine/universities.js)); the case window shows them next to a flag with a link to each official admissions page. Links only: no scores, no rankings.

## Numbers
All counts, each with the command that reproduces it, are in [docs/NUMBERS.md](docs/NUMBERS.md): 389 tests, 6 read-only + 2 confirm-first write agent actions (draft only, never publishes, never decides), 1 MCP tool, 1 external host, 7 scopes, 5 rules in the pack.

## How the five judging criteria map to what to look at
| Criterion | Look at |
|---|---|
| Technological Implementation | [app/manifest.yml](app/manifest.yml) (queue page, portal panel, Rovo agent with 6 actions, MCP tool, daily trigger; one egress host); the deterministic engine in [app/src/engine/](app/src/engine/); [tests](app/src/engine/__tests__/); [CI](.github/workflows/ci.yml) |
| Design | Today's Desk and the case window ([desk.jsx](app/src/frontend/desk.jsx)); plain-language "why flagged"; Simple English student updates; screenshots in [docs/ux/](docs/ux/) |
| Potential Impact | The counsellor's daily problem and the student's clear updates; [docs/ops/ADD_A_COUNTRY.md](docs/ops/ADD_A_COUNTRY.md) (a new country is a data pack) |
| Innovation / Idea | "Code decides, AI explains, a human approves"; receipts; honest source freshness ([docs/13_OFFICIAL_SOURCE_POLICY.md](docs/13_OFFICIAL_SOURCE_POLICY.md)) |
| Presentation | This page, the [README](README.md), the video, [docs/CHANGELOG.md](docs/CHANGELOG.md) and the [decisions log](docs/12_RISKS_AND_DECISIONS.md) |

## Roadmap (not built yet)
Nothing below is in the submission or in the video.
- UK pack next, USA after, then more countries (not built yet; a new country is a data pack, not new code)
- University entry requirements as pack data (not built yet)
- Travel, stay and part-time-work-rule checklists: official-source links only, no booking, no partners (not built yet)
- Unpublish a student update (not built yet)
- A completeness-only readiness view (not built yet)
- A Marketplace listing (not built yet; no Marketplace claim is made anywhere in this submission)

## Honest notes
- The official site's own bot protection can block shared cloud addresses, so the Home Affairs site sometimes answers automated reads with HTTP 403 and sometimes allows them. ProofPass never bypasses a block: it labels the source "Live check blocked" and shows a clearly marked build-time capture instead. Either outcome is correct.
- All cases are fictional, labelled SAMPLE DATA.
- The Rovo agent may count 5 cases where the Desk shows 6: cases that only have checklist items to re-check are not in the agent's affected-case list.
- Rovo's built-in safeguards are a first layer; ProofPass's own hard rules (no outcome predictions, grounded answers only) are a second layer ([golden results](docs/eval/golden_eval_results.md), rows marked "platform").
- Setup can be edited by a Jira admin but not reset to the unsaved state.
- Who built what: [docs/authorship.md](docs/authorship.md).
