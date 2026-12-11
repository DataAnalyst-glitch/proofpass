# Numbers

Every figure below was counted from this repository. Run the command from the repository root to reproduce it.

| What | Value | Command |
|---|---|---|
| Unit tests passing | 389 (0 failing) | `cd app && npm test` (look for `pass 389`, `fail 0`) |
| Rovo agent actions: read-only (`GET`) | 6 | `grep -c "actionVerb: GET" app/manifest.yml` |
| Rovo agent actions: confirm-first write (`CREATE`, draft only, never publishes, never decides) | 2 | `grep -c "actionVerb: CREATE" app/manifest.yml` |
| Rovo MCP tools | 1 (`get-official-sources`) | `grep -A3 "tools:" app/manifest.yml` (the `rovo:mcp` module) |
| External hosts (Forge fetch) | 1 (`immi.homeaffairs.gov.au`) | `grep -A4 "^remotes:" app/manifest.yml` |
| Permission scopes | 7 | `sed -n '/^  scopes:/,/^  external:/p' app/manifest.yml` |
| Rule changes (rules) in the AU Student visa (500) pack | 5 | `node -e "console.log(require('./app/packs/au-500.json').rules.length)"` |
| Official sources in the pack | 2 | `node -e "console.log(require('./app/packs/au-500.json').sources.length)"` |
| Sample cases the in-app loader creates | 3 (`SAMPLE_LIMIT = 3`) | `grep -n "SAMPLE_LIMIT =" app/src/resolvers/sample-core.js` |
| Sample cases in the pack file used to seed the demo site | 10 | `node -e "console.log(require('./app/packs/au-500.sample-cases.json').cases.length)"` |
| Group of Eight universities in the pack (links only) | 8 | `node -e "console.log(require('./app/packs/au-500.json').universities.length)"` |
| Decision records | 56 | `grep -c "^## D-" docs/12_RISKS_AND_DECISIONS.md` |

Notes:
- The five rules and three loader cases are chosen so that, together, every rule change matches at least one sample case (comment in `app/src/resolvers/sample-core.js`).
- The Desk's "N of 5" counter counts rule changes reviewed by counsellors.
