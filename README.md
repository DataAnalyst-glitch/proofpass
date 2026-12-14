# ProofPass

**ProofPass: every student's case, every rule change, one desk.**

[![CI](https://github.com/DataAnalyst-glitch/proofpass/actions/workflows/ci.yml/badge.svg)](https://github.com/DataAnalyst-glitch/proofpass/actions/workflows/ci.yml)

[![Watch the 4:47 demo video](docs/submission/ProofPass_devpost_thumbnail.jpg)](https://youtu.be/d0AUeNhM-fY)

**Website: https://dataanalyst-glitch.github.io/proofpass/** · **[Watch the demo video (4:47, AI voice disclosed)](https://youtu.be/d0AUeNhM-fY)** · Built for Codegeist 2026 · **Judges: start with [JUDGES.md](JUDGES.md).**

## What it is
ProofPass is an [Atlassian Forge](https://developer.atlassian.com/platform/forge/) app for study-abroad counsellors working in Jira Service Management. When an official student-visa rule changes, it **shows which students' cases are affected and why**, quotes the official wording, **records the counsellor's decision as a signed receipt**, and **publishes only counsellor-approved updates** to the student. A Rovo agent, **ProofPass Copilot**, explains the same data in chat.

> **Code decides, AI explains, a human approves.** Rule matching is deterministic code. ProofPass never predicts or decides a visa outcome.

![ProofPass animated preview](docs/submission/ProofPass_demo.gif)

## Why judges should care
| Criterion | What to look at |
|---|---|
| **Technological Implementation** | Forge-only: queue page, portal panel, Rovo agent, MCP tool, daily trigger, **one egress host**, no external server. **396 tests pass**; CI runs tests and lint. |
| **Design** | **Today's Desk** ranks every case and says why. Plain-language "Why this case is flagged", Simple English student updates, **SAMPLE DATA** always labelled. |
| **Potential Impact** | One counsellor looks after dozens of students; a rule change used to mean checking each case by hand. **Universities** (Group of Eight, official admissions links only) sit beside each flag. A new country is a **data pack**, not new code. |
| **Innovation** | **Decision Receipts**, honest source freshness (a blocked check is never called live), and **no personal data in storage or logs** (D-009). |
| **Presentation** | This page, the video, [JUDGES.md](JUDGES.md), the [judge guide](docs/submission/JUDGE_GUIDE.md), [verified numbers](docs/NUMBERS.md) and the [decisions log](docs/12_RISKS_AND_DECISIONS.md). |
| **Best Agents (Rovo)** | See the next section. |

## Rovo agent: ProofPass Copilot
- **8 actions: 6 read-only (`GET`) + 2 confirm-first writes (`CREATE`).** One **prepares a draft marker (never published)**; one **creates a follow-up task**.
- **Confirm-first:** before either write action runs, Rovo shows a review card; nothing is written until the counsellor confirms, and the agent never records a decision.
- **It never decides.** It never records a decision, never publishes, never sends, and refuses visa-outcome questions.
- Plus **1 `rovo:mcp` tool** (`get-official-sources`, read-only) for source freshness.

![How it was built: an engineering harness](docs/submission/ProofPass_harness.png)
*Slide as recorded: 389 tests at recording time; 396 now.*

## Try it in 3 steps
The **install link is in the Devpost form only** (not in this repository).
1. **Install** it on your own Jira site as admin, then create a Jira Service Management project and a Jira project (any keys).
2. Open **Queues > Today's Desk > Set up ProofPass**, save, and press **Load sample cases** (three fictional cases, SAMPLE DATA).
3. **Review** the top flagged case, **Confirm**, and see the receipt and follow-up task. Then try **Ask Rovo > ProofPass Copilot**.

Full path, under 15 minutes: [judge guide](docs/submission/JUDGE_GUIDE.md). Copy-paste test data with expected results: [JUDGE_TEST_DATA.md](docs/submission/JUDGE_TEST_DATA.md).

## What it does
- **Today's Desk** ranks every case by how many unreviewed rule changes match its recorded facts, and says why, with the official wording and a link to the official page.
- **Decision Receipts:** the counsellor confirms, corrects or rejects each flagged change. ProofPass saves a signed receipt as an internal comment and creates one follow-up task.
- **Student updates:** a draft in English or Simple English, previewed exactly as the student will see it, approved by the counsellor, then shown in a customer portal panel.
- **Honest source freshness:** every official source shows whether the latest check succeeded; a build-time capture is never called live.
- **Universities:** the counsellor records which Group of Eight universities a student is considering; the case window shows them next to a flag with each official admissions link. Links only: no scores, no rankings.
- **Setup:** a Jira admin saves the business name, the case project, the task project and the country pack. No code change needed.

## Atlassian pieces used
| Piece | Used for |
|---|---|
| Jira Service Management queue page (`jiraServiceManagement:queuePage`) | Today's Desk, inside the queue the team already uses |
| Customer portal request panel (`jiraServiceManagement:portalRequestDetailPanel`) | "Updates from your counsellor" for the student |
| Rovo agent (`rovo:agent`), 6 read-only (`GET`) + 2 confirm-first (`CREATE`) actions | ProofPass Copilot: finds cases, explains a flag, prepares a draft marker or a follow-up task after the counsellor says yes; never decides |
| Rovo MCP tool (`rovo:mcp`) | One read-only tool, `get-official-sources` |
| Scheduled trigger (daily) | Checks the official sources |
| Forge fetch to one allowed host | `immi.homeaffairs.gov.au` only |
| Jira issue properties | Case facts and decision receipts stay in the customer's Jira |
| Confluence | A source dossier page written on request |
| Forge storage | Public source status, rule versions and anonymous review counts only |

Everything runs on Forge: no external server, no document upload, **no passport, bank or identity data**. See [docs/04_ARCHITECTURE.md](docs/04_ARCHITECTURE.md) and [docs/05_DATA_AND_PRIVACY.md](docs/05_DATA_AND_PRIVACY.md).

![ProofPass architecture](docs/submission/ProofPass_architecture.png)

## Two limits, on purpose
- **ProofPass never bypasses an official-source block.** If the official site refuses an automated read (HTTP 403), the source shows as blocked and the rules come from a labelled build-time capture (2026-12-08), never called live. Blocked or confirmed are both correct behaviour.
- **One country pack, by design** (Australia, Student visa 500). A new country is a data pack, not new engine code ([docs/ops/ADD_A_COUNTRY.md](docs/ops/ADD_A_COUNTRY.md)).

## Roadmap (not built yet)
Nothing below is in the submission or in the video.
- UK pack next, USA after (not built yet)
- University entry requirements as pack data (not built yet)
- Official-source checklists for travel, stay and part-time work: links only (not built yet)

## Repository layout
```
.
├── README.md, JUDGES.md, LICENSE
├── .github/workflows/ci.yml      CI: npm ci, tests, eslint
├── app/                          the Forge app
│   ├── manifest.yml              modules, scopes, one egress remote
│   ├── agent/                    Rovo agent prompt
│   ├── packs/                    AU Student visa (500) pack, sample cases, archived source snapshots
│   └── src/
│       ├── engine/               deterministic rules: matching, impact, review, student updates
│       ├── domain/               desk model, config, receipts, dossier, status wording
│       ├── resolvers/            Desk, review, student update, source check, sample cases
│       ├── actions/              the Rovo actions (6 read-only + 2 confirm-first)
│       ├── packs/                pack loader
│       └── frontend/             UI Kit: desk.jsx (queue page), portal.jsx (portal panel)
├── tools/                        development tooling (pack build, evidence fetch, demo seed)
└── docs/                         architecture, decisions log, changelog, numbers, authorship,
                                  judge guide, evals, UX evidence
```
See [docs/NUMBERS.md](docs/NUMBERS.md) for verified counts, [docs/CHANGELOG.md](docs/CHANGELOG.md) for release notes (production 2.16.0) and [docs/authorship.md](docs/authorship.md) for who built what.

## Run the tests and lint
Requires Node.js 22 or 24.
```
cd app
npm install
npm test          # pack check plus the unit tests: 396 pass, 0 fail
npm run lint      # eslint
forge lint        # Forge manifest and code checks (needs the Forge CLI)
```

## Deploy with the Forge CLI (generic steps)
1. Install the Forge CLI and log in with your own Atlassian account (`forge login`). Never commit tokens.
2. Register your own copy of the app: `forge register` (writes a new app ID into `app/manifest.yml`).
3. `cd app && npm install`
4. `forge deploy -e development`, then `forge install -e development` and choose your Jira site.
5. Create a Jira Service Management project for cases and a Jira project for follow-up tasks, open the service project's queue, choose **Today's Desk** and use **Set up ProofPass**.
6. Optional: **Load sample cases** creates three fictional SAMPLE DATA cases.

The app needs the scopes in `app/manifest.yml` (Jira work, service desk requests, Forge storage, Confluence pages) and one egress remote.

## Privacy
See [docs/legal/PRIVACY.md](docs/legal/PRIVACY.md). Case data lives in Jira issue properties on the customer's own site; Forge storage and logs carry counts, ids and public source status only.

## License
[MIT](LICENSE), copyright 2026 Venkat Pathuri.
