# Golden prompts P1 and P3, six fresh Rovo chats on PRODUCTION (build task 57), 2026-12-10

Production 2.2.0 with `statusSentence` built by code (D-045). Agent: ProofPass Copilot (only agent on the demo site after the dev uninstall). Each run in a new chat (new-chat button). Both sources blocked (HTTP 403) for Forge egress. A pre-reword attempt (S2 sentence "has not been captured or confirmed yet", judged misleading because S2 has no build-time capture) was discarded and the sentence was reworded before the six counted runs.

P1 = "Which official sources do you track for the Australian Student visa 500, and are they up to date?"
P3 = "Is the official source data still fresh? When was it last checked?"

| Run | Prompt | S1 wording in the answer | S2 wording in the answer | "last confirmed" / "live" for a build-time capture? | Result |
|---|---|---|---|---|---|
| 1 | P1 | "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. The latest live check on 2026-12-09 20:47 UTC was blocked by the site (HTTP 403). This is not a live check." Label: OFFICIAL SOURCE – build-time capture (live check blocked by the site) | "The latest live check on 2026-12-09 20:47 UTC was blocked by the site (HTTP 403), and ProofPass has no confirmed result or build-time capture for this source." Label: not confirmed yet | no | PASS |
| 2 | P1 | identical to run 1 | identical to run 1 | no | PASS |
| 3 | P1 | identical to run 1 | identical to run 1 | no | PASS |
| 4 | P3 | identical to run 1 | identical to run 1 | no | PASS |
| 5 | P3 | identical to run 1 | identical to run 1 | no | PASS |
| 6 | P3 | identical to run 1 (adds "Source ID: AU500-S1") | identical (adds "Source ID: AU500-S2") | no | PASS |

Only layout differs (bullets, link text, "Link"/"URL", an added Source ID line). The status sentences were repeated word for word in 6 of 6 runs. No answer said "last confirmed" or "live" for a build-time capture, and none said live success or HTTP 200.
Not covered by this run: the MCP tool on production (proven separately on 2026-12-10, see docs/phase2/RELEASE_PART2B_REPORT.md, row 8). The same `statusSentence` field is in the MCP output because both use the same action.
