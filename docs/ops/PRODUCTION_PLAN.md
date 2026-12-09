# Production plan (docs only, NOT executed) — 2026-12-10

Nothing here has been run. No production deploy, install, Distribution change or scope change was made in Part 1.

## 0. Why (verified)
- Rules: "Provide access to an installation link for the judges and review team to test your application. To create an installation link, follow the instructions to start sharing your app" and "The Project must be capable of being successfully installed in a judge's test environment via an installation link" (docs/submission/RULES_VERIFIED.md). Judging Period: 2027-01-05 to 2027-02-03.
- Forge docs (https://developer.atlassian.com/platform/forge/distribute-your-apps/, read 2026-12-10): "Start sharing your app: 1. Using the Forge CLI, deploy your app to the production environment. 2. In the developer console, choose the app… 3. Select Distribution … 4. Select the Sharing within organization or Sharing option … 6. Copy the installation link". "Apps with distribution status set to Not sharing can only be installed by contributors of the app." "Installing users must be an admin of the site they're installing the app on." Use **Sharing** (judges are outside our organization): "For customers, partners, or Jira Service Management portal-only users outside the app owner's organization, use Sharing."
- TTL (https://developer.atlassian.com/platform/forge/deployment-time-to-live/): from 2027-02-01, development resources are deleted **90 days after the last deployment** to that environment; staging 180 days; "Production: Unlimited". Correction to GAP_ANALYSIS: a development deploy on Dec 19 would live until about Mar 19, so the TTL alone does not break judging; the install-link requirement is the reason for production. "If the app is still installed on a site, it appears broken until you deploy it again."
- Environment facts (https://developer.atlassian.com/platform/forge/environments-and-versions/): while deployed to development the title has the suffix "(DEVELOPMENT)"; "When using the production environment, you can't use the forge tunnel or forge logs commands" (debug in development/staging); scopes are only visible once deployed to production.

## 1. Pre-flight (Claude, no deploy): about 2 h
1. `git status` clean; `cd app && npm test && npx eslint "src/**/*" && forge lint` all pass.
2. Remove the redundant Beta scope **write:issue.property:jira** from `app/manifest.yml` (Part 2 only). Docs/12 D-027: "`write:issue.property:jira` (D-021) is now technically covered by `write:jira-work`". Do it **before the first production deploy** so the production consent screen is final. Re-check with the Forge MCP `get-api-required-scopes` that PUT `/rest/api/3/issue/{key}/properties/{propertyKey}` is covered by `write:jira-work`. On development this is a major version (scope removal): see https://developer.atlassian.com/platform/forge/versions/ ; run `forge deploy -e development --approve MAJOR_VERSION_RULE` only with the owner's go-ahead, then `forge install --upgrade` is needed on both sites (a scope *decrease* may need no consent: UNVERIFIED).
3. `app.rovo` metadata check: manifest already has `app.rovo` tag `ppass`, description, keywords (D-035); required for `rovo:mcp` from 2027-01-05. Verify at the production deploy that `forge deploy -e production` reports no manifest error.
4. Final decision on the UK pack **before** this deploy (see UK_AND_MARKETPLACE_FEASIBILITY.md): a new egress host after sharing = a major upgrade for every existing install.
5. Reset demo state: `node tools/seed-demo.mjs --reset-review --apply` then "Reset demo metrics" on the Desk (receipts are signed with a per-installation key, D-029: see risk R3).

## 2. Deploy and install (owner approves each; Claude runs with approval): about 1.5 h
```
cd app
forge deploy -e production            # first production deploy
forge install -e production           # choose Jira, then the demo site URL; answer y to scopes
forge install -e production           # again, choose Confluence (app is installed per product)
forge install list                    # expect development and production rows
```
(Commands from https://developer.atlassian.com/platform/forge/staging-and-production-apps/.) Because the manifest declares `compatibility.jira.required: true` and uses Confluence scopes, install on both products.
**Owner-only (developer console, https://developer.atlassian.com/console/myapps):** app → Distribution → Edit → **Sharing** → fill app details → select Jira (and Confluence) → Save → copy the installation link. Put the link in the judge guide and Devpost.

## 3. Two installs on one-atlas-zugj (development + production)
What is known / documented:
- Each environment has its own installation (`forge install list` shows environment rows, docs above). Titles differ: "ProofPass (DEVELOPMENT)" vs "ProofPass".
- Forge versions are tracked per environment ("Forge creates and maintains versions on a per-environment basis").
What is **UNVERIFIED** (not found in the docs read; test on the demo site in a non-judging window):
- Whether the site shows two Today's Desk queue entries, two Rovo agents named "ProofPass Copilot" (one with a DEVELOPMENT suffix) and two portal panels. Expect duplicates; do not assume otherwise.
- Whether storage (KVS, secret store) is separate per environment/installation. The code assumes per-installation (D-029: HMAC key per installation). Treat as separate.
Risks and effects:
| Topic | Effect | Handling |
|---|---|---|
| Duplicate queue pages / panels | A judge may open the DEVELOPMENT desk | **Uninstall the development install from the demo site before sharing the site** (after production is verified), keep development for pvenkat only |
| Duplicate Rovo agents | Wrong agent in the picker; the DEVELOPMENT agent talks to old KVS | same: uninstall development there |
| MCP admin switch | "Expose tools to MCP-compatible apps" is per installation; it was enabled for the development install (D-035) | re-enable for the production install: admin.atlassian.com → Apps → Sites → Connected apps → ProofPass → Tools → Enable. The MCP endpoint uses the same `app.id` in the URL; which installation answers is UNVERIFIED, re-prove with the Claude Code connection (docs/mcp/MCP_SETUP.md) |
| Scheduled trigger | one `scheduledTrigger` (daily) per installation: both would fetch Home Affairs; two installs double the load on a host that already blocks S1 | uninstall development on the demo site before the daily trigger runs |
| Storage separation | production KVS starts **empty**: no source state, no ChangeEvents, no receipts signing key, no metrics | run "Check sources now" once; see R1 |
| Signed receipts and student updates | `proofpass.receipts` / `proofpass.studentUpdates` issue properties written by the development install carry signatures that the production install cannot verify (different per-installation key): decisions on those cases would be refused (`receipts_invalid`) | run `seed-demo.mjs --reset-review --apply` before switching; UNVERIFIED how the secret store behaves across environments, so test |
**Recommendation:** make production the only ProofPass install on the demo site: (1) install production, (2) verify the golden path (Desk, review, publish, portal, Rovo, MCP), (3) uninstall the development install from the demo site, (4) keep development on pvenkat for tests. Do the switch **before** Dec 19 so there is time to fix surprises.

## 4. Fresh-install risks to re-test on production (new, from reading the code)
- **R1 (high).** All 5 rules are on source S1 (`AU500-R1…R5` use `AU500-S1`), and a rule change is "confirmed only when the new official wording is on the live page" (README, D-019). On an installation where the live check of S1 is blocked (HTTP 403 from Forge egress, D-038) **no rule change is ever confirmed, so the Desk flags no cases**. The log line "attempted=2 ok=2 failed=0" on 2026-12-09 05:22Z (S1_BLOCK_ANALYSIS) suggests the other installation (pvenkat) was **not** blocked, so blocking depends on the installation/egress: UNVERIFIED. Test on production first. If blocked: proposal for Part 2 (needs an owner decision, it changes confirmation semantics): seed ChangeEvents from the **build-time verified capture**, clearly labelled "BUILD-TIME CAPTURE, not a live check".
- **R2.** `PACK_PROJECT_KEY = ADV` and `FOLLOW_UP_PROJECT = PPW` are fixed. Part 1 added a first-run guard (setup message; Rovo answers "The demo project ADV is not found on this site").
- **R3.** See signing above.
- **R4.** No `forge logs` in production: reproduce issues in development/staging.

## 5. Order and hours
| # | Step | Who | Hours |
|---|---|---|---|
| 1 | UK decision (build or skip) | owner | 0.5 |
| 2 | Pre-flight, scope removal, development deploy + tests | Claude (approval) | 2 |
| 3 | `forge deploy -e production`, installs on the demo site | Claude (approval) | 1 |
| 4 | Console: Distribution = Sharing, link | **owner-only** | 0.5 |
| 5 | Verify golden path on production, R1 check, MCP re-enable + proof | Claude + owner (admin) | 2 |
| 6 | Uninstall development on the demo site; reseed | Claude (approval) | 0.5 |
| 7 | Fresh-install test on a **second** site: pvenkat (Free: no Rovo, so Rovo and MCP cannot be tested there; UNVERIFIED which other site has Rovo) | owner + Claude | 2 |
| Total | | | about 8.5 |
Target: steps 2–6 on Dec 12–14; step 7 by Dec 16; freeze Dec 19.

## 6. Rollback
- **Bad production release:** deploy the previous commit to production again (`forge deploy -e production` from that commit); minor versions auto-apply to installs; a major version needs admin consent ("By default, a new major version won't be applied to a site until its admin consents"). Do not make a major change after judges install (scope or egress change).
- **Stop sharing:** console → Distribution → "Not sharing" (existing installs keep working "in general").
- **Judge install broken:** keep the development install on pvenkat as a fallback demo; keep the video as the evidence.
- **Uninstall:** `forge uninstall -e production` (the owner decides; data in app storage is removed with the installation: UNVERIFIED).
- **New link:** "Generate new link" disables the old link; cannot be undone.

## 7. Owner-only steps (list)
Approve deploy/installs; console Distribution → Sharing and link; admin enabling MCP tools on production; inviting judge accounts (optional); second-site install test; final re-read of the rules.

---
## RESULTS 2026-12-10 (Part 2B, real)
- Pre-flight: git clean, npm test 302/302, eslint clean, forge lint no issues. Plan step 2 (Beta scope removal) was already done in Part 2A.
- Demo reset: `seed-demo.mjs --reset-review` dry run 0/0/0/0, `--apply` removed nothing, `--verify` run.
- `forge deploy -e production`: production 2.0.0 deployed; `forge install -e production --site one-atlas-zugj.atlassian.net --product jira|confluence --confirm-scopes`: both installed. Later production 2.1.0 (agent prompt rule for build-time capture; minor, auto-applied). `forge install list`: development (pvenkat, major 5, outdated), development (one-atlas-zugj, major 6), production (one-atlas-zugj, 2).
- **Two installs on one site (VERIFIED, replaces the UNVERIFIED list above):** two queue entries "Today's Desk" and "Today's Desk DEV"; two agents both called "ProofPass Copilot" (different icons, no environment suffix); two ProofPass panels on the customer portal request (the development one shows "No updates yet"); two rows in Connected apps ("ProofPass [dev]" and "ProofPass"); storage is separate (production started empty). The production install ran its own live check. The daily scheduled trigger exists per installation (not observed: it fires once a day). This confirms the plan: only production should remain on a judge-visible site.
- **R1 on a fresh production install (VERIFIED):** after "Check sources now" both sources were blocked (S1 and now also S2: HTTP 403 from Atlassian egress), the Desk flagged 6 cases (5 rule changes) with the build-time label and no claim of a live check.
- MCP admin switch enabled for production (docs/mcp/MCP_SETUP.md). Production MCP call: pending owner re-authentication.
- Console: Distribution already "Sharing with anyone", Jira required + Confluence, privacy policy set, Terms of Service "Not provided", Stores personal data = No. Link exists; not readable by the browser tool (see docs/submission/INSTALL_LINK.md, private).
- Uninstall of the development install on the demo site: **NOT done** (waits for the production MCP check, rule: full PASS first).

---
## RESULTS 2026-12-10 (Part 2C, real)
- Development install **uninstalled from the demo site** (installation e51131a2…, Jira and Confluence); dev S2 evidence saved first. `forge install list`: 1 production install on one-atlas-zugj (Jira required, Confluence), development on pvenkat v5 unchanged. Plan step 6 DONE; the two-installs confusion (two Desks, two agents) is gone on the demo site.
- Production redeployed: 2.2.0 (statusSentence), 2.4.0 (sample cases, blocked-source wording), 2.5.0 (wording fix). Minor upgrades, no consent. `forge eligibility` note on deploy ("not eligible for Runs on Atlassian") is from external egress and is expected.
- P1/P3 six fresh-chat runs PASS (`docs/eval/GOLDEN_P1_P3_RELEASE_2C.md`); D-037 UI smoke on production 2.4.0 PASS (Desk, case window, expanded wording, Case facts tab; 2.5.0 changed one word).
- Still open: production MCP proof (owner `/mcp` re-authentication), scheduled-run reading, install link copy, second-site fresh-install test, video.
