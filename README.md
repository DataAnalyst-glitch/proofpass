# ProofPass: every student's case, every rule change, one desk.

[![CI](https://github.com/DataAnalyst-glitch/proofpass/actions/workflows/ci.yml/badge.svg)](https://github.com/DataAnalyst-glitch/proofpass/actions/workflows/ci.yml)

ProofPass is an [Atlassian Forge](https://developer.atlassian.com/platform/forge/) app for study-abroad counsellors. When an official student-visa rule changes, it shows which students' cases are affected, explains why from the official wording, records the counsellor's decision, and publishes only counsellor-approved updates to the student.

Built for the Codegeist 2026 hackathon. **Judges: start with [JUDGES.md](JUDGES.md).**

Devpost: [link](LINK_TO_ADD)  Video: [link](LINK_TO_ADD)

> **Code decides, AI explains, a human approves.** Rule matching is deterministic code. The Rovo agent only reads and explains. Nothing reaches a student without a counsellor's approval. ProofPass never predicts or decides a visa outcome.

## What it does
- **Today's Desk** ranks every case by how many unreviewed rule changes match its recorded facts, and says why ("Why this case is flagged"), with the official wording and a link to the official page.
- **Decision Receipts:** a counsellor confirms, corrects or rejects each flagged rule change. ProofPass saves a signed receipt as an internal comment and creates one follow-up task.
- **Student updates:** a draft in English or Simple English, previewed exactly as the student will see it, then approved by the counsellor and shown in a panel on the customer portal.
- **Honest source freshness:** every official source shows whether the latest check succeeded. A blocked check is labelled as such, and a build-time capture is never called live.
- **Universities:** the counsellor records which Group of Eight universities a student is considering or has applied to; the case window shows them next to a rule-change flag with a link to each official admissions page. Links only: no scores, no rankings.
- **Setup:** a Jira admin saves the business name, the case project, the task project and the country pack. No code change is needed.

## Atlassian pieces used
| Piece | Used for |
|---|---|
| Jira Service Management queue page (`jiraServiceManagement:queuePage`) | Today's Desk, inside the queue the team already uses |
| Customer portal request panel (`jiraServiceManagement:portalRequestDetailPanel`) | "Updates from your counsellor" for the student |
| Rovo agent (`rovo:agent`) with 6 read-only actions (`GET`) + 2 confirm-first write actions (`CREATE`: prepare a draft marker, create a follow-up task) | ProofPass Copilot: finds cases, explains a flag, prepares a draft for approval, never publishes and never decides |
| Rovo MCP tool (`rovo:mcp`) | One read-only tool, `get-official-sources`, for source freshness |
| Scheduled trigger (daily) | Checks the official sources |
| Forge fetch to one allowed host | `immi.homeaffairs.gov.au` only |
| Jira issue properties | Case facts and decision receipts stay in the customer's Jira |
| Confluence | A source dossier page written on request |
| Forge storage | Public source status, rule versions and anonymous review counts only |

Everything runs on Forge. There is no external server and no document upload: ProofPass stores no passport, bank or identity data. See [docs/04_ARCHITECTURE.md](docs/04_ARCHITECTURE.md) and [docs/05_DATA_AND_PRIVACY.md](docs/05_DATA_AND_PRIVACY.md). 
![ProofPass architecture](docs/submission/ProofPass_architecture.png)

## Known limitations (honest list)
- **The official site may refuse automated reads.** The official site's own bot protection can block shared cloud addresses, so the Home Affairs website sometimes answers automated requests with HTTP 403 and sometimes allows them. ProofPass never bypasses a block: it shows the latest check as blocked and labels the build-time capture (verified 2026-12-08) as not a live check. Either outcome is shown as it is.
- **SAMPLE DATA only.** All demo cases are fictional and labelled SAMPLE DATA. No real student data is included.
- **No outcome decisions.** ProofPass does not predict, score or decide admission or visa outcomes and gives no legal advice.
- **Counts can differ between surfaces.** The Rovo agent may count five cases where the Desk shows six, because cases that only have checklist items to re-check are not counted by the agent's affected-case list.
- **A case with no case facts cannot be matched** to rule changes, and can make the reviewed counter read as fully reviewed until case facts are added (decision D-054).
- Only the Australian Student visa (subclass 500) pack is built. A second country is a new data pack, not new engine code (docs/ops/ADD_A_COUNTRY.md).
- A saved Setup can be edited by a Jira admin but not reset to the unsaved state.

## What it does not do
- It does not predict, score or decide admission or visa outcomes, does not rank or compare universities, and gives no legal advice.
- It does not collect or store documents, passport, bank or identity data.
- It does not write anything to a student, or change any case, without a counsellor's approval. The Rovo agent has 6 read-only actions + 2 confirm-first write actions (draft only, never publishes, never decides): it asks the counsellor first, saves a draft marker or creates one follow-up task, and nothing reaches a student.
- It does not bypass a website's block. If an official site refuses an automated read, ProofPass says so.
- It does not call any server other than `immi.homeaffairs.gov.au`, and it has no server of its own.

## Roadmap (not built yet)
Nothing below is in the submission or in the video.
- UK pack next, USA after, then more countries (not built yet; a new country is a data pack, not new code)
- University entry requirements as pack data (not built yet)
- Travel, stay and part-time-work-rule checklists: official-source links only, no booking, no partners (not built yet)
- Unpublish a student update (not built yet)
- A completeness-only readiness view (not built yet)
- A Marketplace listing (not built yet; no Marketplace claim is made anywhere in this submission)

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
│       ├── resolvers/            Desk, review, student update, live check, sample cases
│       ├── actions/              the Rovo actions (6 read-only + 2 confirm-first write)
│       ├── packs/                pack loader
│       └── frontend/             UI Kit: desk.jsx (queue page), portal.jsx (portal panel)
├── tools/                        development tooling (pack build, evidence fetch, demo seed)
└── docs/                         architecture, decisions log, changelog, numbers, authorship,
                                  judge guide, evals, UX evidence
```
See [docs/NUMBERS.md](docs/NUMBERS.md) for verified counts and [docs/authorship.md](docs/authorship.md) for who built what.

## Run the tests and lint
Requires Node.js 22 or 24.
```
cd app
npm install
npm test          # pack check plus the unit tests (389 at the time of writing)
npm run lint      # eslint
forge lint        # Forge manifest and code checks (needs the Forge CLI)
```

## Deploy with the Forge CLI (generic steps)
1. Install the Forge CLI and log in with your own Atlassian account (`forge login`). Never commit tokens.
2. Register your own copy of the app: `forge register` (this writes a new app ID into `app/manifest.yml`).
3. `cd app && npm install`
4. `forge deploy -e development`, then `forge install -e development` and choose your Jira site.
5. Create a Jira Service Management project for cases and a Jira project for follow-up tasks, open the service project's queue, choose **Today's Desk** and use **Set up ProofPass**.
6. Optional: **Load sample cases** creates three fictional SAMPLE DATA cases.

The app needs the scopes in `app/manifest.yml` (Jira work, service desk requests, Forge storage, Confluence pages) and one egress remote.

## Privacy
See [docs/legal/PRIVACY.md](docs/legal/PRIVACY.md). Case data lives in Jira issue properties on the customer's own site; logs carry counts and ids only.

## License
[MIT](LICENSE), copyright 2026 Venkat Pathuri.
