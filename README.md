# ProofPass

**Every student's case, every rule change, one desk.**

ProofPass is an Atlassian Forge app for study-abroad counsellors. When an official visa rule changes, it shows which students' cases are affected and why. The counsellor makes every decision.

[![CI](https://github.com/DataAnalyst-glitch/proofpass/actions/workflows/ci.yml/badge.svg)](https://github.com/DataAnalyst-glitch/proofpass/actions/workflows/ci.yml)

[![Watch the 4:47 demo video](docs/submission/ProofPass_devpost_thumbnail.jpg)](https://youtu.be/d0AUeNhM-fY)

**Website: https://dataanalyst-glitch.github.io/proofpass/** · **[Watch the demo video (4:47, AI voice disclosed)](https://youtu.be/d0AUeNhM-fY)** · Built for Codegeist 2026 · **Judges: start with [JUDGES.md](JUDGES.md).**

## Install (one click)

Install ProofPass on a Jira Cloud site in one click: [Install ProofPass](https://developer.atlassian.com/console/install/d6096dee-2356-4cb9-8dd5-cf091e5756f5?signature=AYABeIBJ5DDJ2HZbwcfimA77PBoAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgleVS59AAadLF9mlIauysgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDONlQZ8iLN7nqOM%2FCAIBEIA7N0%2Fuc0DA0Xf9NN5BGcNGH%2FxWcLfHhxGJPg9i%2BABR51qqmZ4zB3EXFFEjDegjjV%2FZURBKcmaKI624eKwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFLTzZWjgAwRjw%2F2yDASM6%2FAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMZWqjVkKgPHnu94xIAgEQgDueQxyR%2FyWbyIiSi%2FQyQ27VE%2B5VR6wTMLqzqjTbPg%2FZfwsCR1HChcWxPlcdGNEov6tL6stuTFsSIAL93wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAf1HnqwgZsWhSpVW1RjcuJ0AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxaGseZCc9UXma6XIkCARCAOyqNnt47T7roP6J%2F5wMO7MOW4Cdh318tAf%2B3hhYJGonlWMRbpgoZxC%2Bo5APfdFE08%2F6xTsnI2nd0QGhAAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJzOMQDqsHi%2F3jAmK5ajN8%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIOR0JtDc87V%2Fs5mPkObmvoUD11tFf%2FX5AW1P6j7EmIIklprdb8HM%2FO4002wmD9iyPW2xw%2Bgk8bpuj6P5XWh%2BpHGJo%3D&product=jira&product=confluence)

The first install asks you to approve the app's scopes. After that, a short guided setup asks for a business name, the case project and the task project.

## The problem

Student-visa rules change while applications are already in progress. A counsellor then has to open case after case to find who is affected, check the official page, and explain the change to each student. If one case is missed, the student may prepare the wrong documents.

## What it is
ProofPass is an [Atlassian Forge](https://developer.atlassian.com/platform/forge/) app for study-abroad counsellors working in Jira Service Management. When an official student-visa rule changes, it **shows which students' cases are affected and why**, quotes the official wording, **records the counsellor's decision as a signed receipt**, and **publishes only counsellor-approved updates** to the student. A Rovo agent, **ProofPass Copilot**, explains the same data in chat.

> **Code decides, AI explains, a human approves.** Rule matching is deterministic code. ProofPass never predicts or decides a visa outcome.

![ProofPass animated preview](docs/submission/ProofPass_demo.gif)

## Architecture

![ProofPass architecture](docs/img/architecture.png)

One Forge app with one egress host: a daily source check feeds a rules engine in code, the counsellor decides, and the Rovo agent only explains and drafts.

## 5-minute judge path

Start with [JUDGES.md](JUDGES.md). Step by step: the [judge guide](docs/submission/JUDGE_GUIDE.md). Copy-paste test data with expected results: [JUDGE_TEST_DATA.md](docs/submission/JUDGE_TEST_DATA.md). The short version is [Try it in 3 steps](#try-it-in-3-steps) below.

## Why judges should care
| Criterion | What to look at |
|---|---|
| **Technological Implementation** | Forge-only: queue page, portal panel, Rovo agent, MCP tool, daily trigger, **one egress host**, no external server. **389 tests pass**; CI runs tests and lint. |
| **Design** | **Today's Desk** ranks every case and says why. Plain-language "Why this case is flagged", Simple English student updates, **SAMPLE DATA** always labelled. |
| **Potential Impact** | Without it, a rule change means checking each case by hand. **Universities** (Group of Eight, official admissions links only) sit beside each flag. A new country is a **data pack**, not new code. |
| **Innovation** | **Decision Receipts**, honest source freshness (a blocked check is never called live), and **no personal data in storage or logs** (D-009). |
| **Presentation** | This page, the video, [JUDGES.md](JUDGES.md), the [judge guide](docs/submission/JUDGE_GUIDE.md), [verified numbers](docs/NUMBERS.md) and the [decisions log](docs/12_RISKS_AND_DECISIONS.md). |
| **Best Agents (Rovo)** | See the next section. |

## Rovo agent: ProofPass Copilot
- **8 actions: 6 read-only (`GET`) + 2 confirm-first writes (`CREATE`).** One **prepares a draft marker (never published)**; one **creates a follow-up task**.
- **Confirm-first:** before either write action runs, Rovo shows a review card; nothing is written until the counsellor confirms, and the agent never records a decision.
- **It never decides.** It never records a decision, never publishes, never sends, and refuses visa-outcome questions.
- Plus **1 `rovo:mcp` tool** (`get-official-sources`, read-only) for source freshness.

![How it was built: an engineering harness](docs/submission/ProofPass_harness.png)
*How it was built: an engineering harness (389 tests).*

## Try it in 3 steps
Use the [Install (one click)](#install-one-click) link at the top.
1. **Install** it on your own Jira site as admin (link above), then create a Jira Service Management project and a Jira project (any keys).
2. Open **Queues > Today's Desk > Set up ProofPass**, save, and press **Load sample cases** (three fictional cases, SAMPLE DATA). Then press **Check sources now** once: on a new install no case is flagged until this first check.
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
| Scheduled trigger (daily) | Checks the official sources; when the official quote appears it also updates the evidence state of the rule change automatically, but it never records a counsellor decision |
| Forge fetch to one allowed host | `immi.homeaffairs.gov.au` only |
| Jira issue properties | Case facts and decision receipts stay in the customer's Jira |
| Confluence | A source dossier page written on request |
| Forge storage | Public source status, rule versions and anonymous review counts only |

Everything runs on Forge: no external server, no document upload, **no passport, bank or identity data**. See [docs/04_ARCHITECTURE.md](docs/04_ARCHITECTURE.md) and [docs/05_DATA_AND_PRIVACY.md](docs/05_DATA_AND_PRIVACY.md).

## Design choices
- **ProofPass never bypasses an official-source block.** If the official site refuses an automated read (HTTP 403), the source shows as blocked and the rules come from a labelled build-time capture (2026-12-08), never called live. Blocked or confirmed are both correct behaviour.
- **One country pack** (Australia, Student visa 500). A new country is a data pack, not new engine code ([docs/ops/ADD_A_COUNTRY.md](docs/ops/ADD_A_COUNTRY.md)).

## Roadmap
Planned next, after the submission:
- UK pack, then USA
- University entry requirements as pack data
- Official-source checklists for travel, stay and part-time work: links only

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
npm test          # pack check plus the unit tests: 389 pass, 0 fail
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
