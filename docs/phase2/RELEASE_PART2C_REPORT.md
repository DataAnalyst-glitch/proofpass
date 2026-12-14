# Release Part 2C report (build task 57), 2026-12-10

## Results
| Task | Result | Evidence |
|---|---|---|
| 1 MCP production proof | **NOT DONE (blocked, by owner order moved last)**: Claude Code lists only `get-official-sources_development`. Needs `/mcp` clear authentication, authenticate, new session. | owner steps in the final message |
| 2 Dev evidence, then dev uninstall | DONE | `docs/submission/evidence/DEV_S2_LIVE_EVIDENCE.md` (S2 "Confirmed", last confirmed 2026-12-08 23:21 UTC, snapshot 74a8a5f131c9; screenshot gitignored). Uninstalled installation e51131a2… (development, the demo site). `forge install list`: production on the demo site (v2, Jira + Confluence); development on the build site v5 (unchanged) |
| 3 statusSentence | DONE | D-045; 4 states unit-tested; production 2.2.0+; P1 x3 and P3 x3 in fresh chats, 6/6 PASS (`docs/eval/GOLDEN_P1_P3_RELEASE_2C.md`) |
| 4 Fresh-install blocked-source Desk | DONE (wording and link only); scheduled-run reading not recorded in this report | `docs/ops/S1_BLOCK_ANALYSIS.md` section 7. No scheduled run has fired on production yet (only a manual run on 2026-12-09 20:47 UTC, 0 of 2 ok) |
| 5 Load sample cases | DONE; button not clicked in a clean ADV | D-046; 11 new tests; core run live against a throwaway JSM project PPZT (created and deleted; ADV and PPW untouched): create 3, second click 0, remove 3 |
| 6 Distribution check | DONE | ToS not required for Sharing with a link (rules audit, section D; internal note, not included in this repository) |
| 7 Rules audit | DONE | rules audit (internal note, not included in this repository) |
| 8 Judge guide | DONE | path (a) with Load sample cases, path (c) = CONTACT_EMAIL placeholder |
| 9 Reviews, smoke, docs, commit | DONE | qa-verifier READY (319/319; defects 1-2 fixed), security-reviewer PASS (no critical/high; confirm step and ADV-only guard added); D-037 smoke PASS on production 2.4.0 and again on 2.6.0 |

## Tests
`npm test`: 319 tests, 319 pass, 0 fail (was 302). `eslint`: clean. `forge lint`: no issues. Manifest and scopes identical to 5590f20.

## Findings worth knowing
1. Jira's search index lags after creating issues (live: 0 results after 6 s). Search-only idempotency would have duplicated the samples. Fixed with a KVS key marker plus direct reads (also for the Desk list).
2. The Desk only works in a project with the key ADV, so the sample button could not be clicked in a clean ADV on the demo site (ADV exists, and must not be touched). Test it on a second site.
3. The pack has five rule changes, not six; the three sample cases match all five.
4. Sample requests have no request type, so they do not appear in the customer portal (student panel).
5. S2 has no build-time capture in app state; its sentence says so plainly.
6. I briefly closed build task 56 by mistake and reopened it (its MCP proof was still open then; it passed on 2026-12-10).
   Update 2026-12-10: MCP proof on production now PASS (see Part 2B report row 8).

## Security/privacy
No new scopes or egress; sample data fictional; KVS holds issue keys only. Optional low items not done: ISO validation inside `status-sentence.js`.

## Decisions for the owner
1. Run the `/mcp` steps, then task 1 (production MCP proof) decides whether "Best app with Atlassian MCP" is a credible alternative; recommended bonus stays Best Agents.
2. Test Load sample cases once on a clean second site (ADV + PPW created by hand).
3. Terms of Service: leave "Not provided" (not required) or add it yourself.
4. Fill CONTACT_EMAIL in the judge guide; copy the install link into the submission notes (internal note, not included in this repository).
5. Remove the scheduled-run gap: read the Desk after the next daily run (about 2026-12-10 20:47 UTC if it follows the manual run) and add the result to S1_BLOCK_ANALYSIS section 7.
