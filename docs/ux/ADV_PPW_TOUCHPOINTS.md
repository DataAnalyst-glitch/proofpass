# ADV / PPW touch-points (Phase 0 gate, 2026-12-11)

Scope of grep: `app/src`, `app/manifest.yml`, `app/agent`, `app/packs`, `tools/`, tests.
Method: `grep -nE "\b(ADV|PPW)\b|the build tracker"`; the build tracker hits are only Jira keys in comments (not a project assumption in code).

## Production code that must read the config (`app/src`)
| # | File:line | Purpose today | How it reads config |
|---|-----------|---------------|---------------------|
| 1 | domain/copilot.js:9 `PACK_PROJECT_KEY='ADV'`, :15 `CASE_KEY` regex, :94 `checkCase` | Rovo actions accept only ADV-n keys, issue must be in ADV | key regex + project compared to `config.caseProjectKey` (passed in) |
| 2 | actions/action-core.js:2,15,54,57,73,106,114,123,128 | Rovo actions: case search, agent check, key regex, first-run guard | `makeActions` loads config from KVS per call (`loadConfig(kvs)`) |
| 3 | domain/receipts.js:4,65 `FOLLOW_UP_PROJECT='PPW'` | follow-up task is created in PPW | `followUpTaskFields(..., taskProjectKey)` |
| 4 | resolvers/desk.js:14,84,93 | task label search + issueExists check in PPW | functions take the task project key |
| 5 | resolvers/review-core.js:102 (+6,68,178 comments) | error text names PPW | text built from config |
| 6 | resolvers/desk-core.js:126,132 | sample cases only in `ADV` | compare with `config.caseProjectKey` |
| 7 | resolvers/desk-core.js:61-64 + domain/setup.js (whole file) | first-run guard names ADV/PPW | `checkSetup({config,...})` |
| 8 | frontend/desk.jsx:825 (comment), header | Desk header, setup message | server sends config summary (consultancy name) |
| 9 | agent/copilot-prompt.txt:1,7,32 ; manifest.yml:30,32,56,62,73,99,105,110,116 | example keys "ADV-5" in prompts/descriptions | examples only, no logic. Reworded to "for example ADV-5" / generic; the prompt says cases live in the consultancy's configured project |
| 10 | domain/student-update.js / engine/student-updates.js | student update text | add consultancy name from config (no hard-code today) |

Not touched: scheduledTrigger (`dailySourceCheck`) and the MCP tool `get-official-sources` read public source state only, no project. Student panel (`portal.js`) takes the request key from the invocation context, no project key; it only needs the consultancy name for display.

## Fixtures / data (stay as they are)
- `app/packs/au-500.sample-cases.json`: ADV-1..ADV-10 request keys (demo fixtures; sample-case creation uses the *created* keys, not these).
- Tests: ~25 test files use ADV/PPW fixtures - kept; defaults must keep them green.
- `tools/seed-demo.mjs`, `tools/p360.mjs`: dev tooling for the demo site / build Jira, not shipped in the app.

## Scope / egress / module check
- Admin check: `isSiteAdmin()` already exists (`GET /rest/api/3/mypermissions?permissions=ADMINISTER`, asUser, scope `read:jira-work`). **No new scope.**
- Project dropdowns: `GET /rest/api/3/project/search` (asUser, `read:jira-work`; filter `projectTypeKey=service_desk` for cases). **No new scope.**
- Config storage: Forge KVS (`storage:app`), one key. **No new scope/egress/module** (Setup is inside the existing queuePage).
- Result: design allowed.

## Phase 1 estimate
Roughly 12 production files, 1 new domain module, 1 new resolver pair, UI form ~150 lines, ~40 new tests: **about 4-5 hours -> GO.**
