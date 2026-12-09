# Release Part 2B report (P360-56), 2026-12-10

## Golden path on PRODUCTION (SAMPLE ADV-2 only)
| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Production deploy 2.0.0 (then 2.1.0), install Jira + Confluence on the demo site | PASS | `forge install list` |
| 2 | Desk loads (empty storage), first "Check sources now" | PASS | both sources blocked (403); build-time label; 6 cases flagged |
| 3 | "Why flagged" | PASS | case window text with build-time sentence |
| 4 | Confirm decision, receipt, PPW task | PASS | rcpt-99cec2c0429dbef4, PPW-7 |
| 5 | Student update publish | PASS | "Student update (1 sent)" |
| 6 | Portal panel (temporary participant, removed after, participants 0) | PASS | text "(verified from the official page at build time on 2026-12-08)"; note two panels with two installs |
| 7 | Rovo ProofPass Copilot, golden question 1 | PASS after fix | first answer said "Last confirmed on ..." (FAIL); prompt rule added, prod 2.1.0; second answer used the build-time sentence and "This is not a live check" |
| 8 | MCP get-official-sources on production | PASS (2026-12-10) | Claude Code lists `mcp__proofpass-forge__get-official-sources` (no `_development` suffix). Call returned: S1 label "OFFICIAL SOURCE – build-time capture (live check blocked by the site)", `latestLiveCheck` blocked 403 at 2026-12-09T20:47Z, `lastConfirmed` null, build-time capture 2026-12-08, stale true; S2 "not confirmed yet", no capture. No "live" wording for blocked sources; latestLiveCheck and lastConfirmed kept separate. |
| 9 | Confluence dossier button | PASS | page version 2, build-time wording, no "last confirmed null" |
| 10 | Restore | PASS | `--reset-review --apply` removed 1/1/1/1; dry run 0/0/0/0; Desk metrics reset ("Based on 0 decisions") |

## Not done (by rule)
CORRECTION 2026-12-10: the development install on the demo site is no longer present (see `forge install list` below; the removal was recorded in the P360-57 work). The earlier text here, "Development install NOT uninstalled", is out of date. Install link not copied (browser tool blocks reading it). Devpost draft untouched.

## forge install list (read only, 2026-12-10, run from `app/`)
| Environment | Site | Products | Version | Status |
|---|---|---|---|---|
| development | pvenkat.atlassian.net | Jira, Confluence | 5 | Outdated app |
| production | one-atlas-zugj.atlassian.net | Jira, Confluence | 2 | Up-to-date |

Result: the demo site one-atlas-zugj has ONLY the production install. pvenkat has only the development install at major 5, as expected for the fresh-install test site. Nothing was changed by this command. (Run from the repo root it fails with `manifest-file-required`; it must be run in `app/`.)
