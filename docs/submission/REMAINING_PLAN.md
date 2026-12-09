# Remaining plan: 2026-12-10 to 2026-12-22 (internal submit 2026-12-22 20:00 IST)

Real deadline: 2026-12-22 12:00 PT (= 2026-12-23 00:30 IST). Feature freeze 2026-12-19. **No feature work is planned after this.** Only fixes for defects found in testing, each with a Jira key and a recorded decision.

## Only the owner can do
| Date | Task | Notes |
|---|---|---|
| Dec 11 | Copy the production install link into `docs/submission/INSTALL_LINK.md` and the Devpost field | I cannot read it from tooling |
| Dec 11 | Set `CONTACT_EMAIL` in the judge guide | |
| Dec 12-13 | Second-site test on pvenkat: install via the link as a different admin, run **Load sample cases**, Check sources, Copilot | pvenkat holds development v5; tell me the result, I do not touch it |
| Dec 13 | Owner check (`OWNER_CHECK_MASTER.md`) | |
| Dec 14 | Decide the bonus prize (see `BONUS_PRIZE_OPTIONS.md`) | |
| Dec 15-17 | Record the video: under 5 minutes, no music, no logos, public on YouTube; upload | shots in `VIDEO_SHOTS.md` |
| Dec 18 | Open the Devpost "Create project" flow and paste or screenshot the real field list, since the form was never seen | |
| Dec 19-21 | Fill the Devpost form: name, pitch, personal fields (A8, A9, F7, F16, F17), links, video, bonus write-up | |
| Dec 21 | Confirm India eligibility (RULES_VERIFIED, UNVERIFIED legal point) | do this earlier if possible |
| Dec 22 | Submit by 20:00 IST, then re-open the project and check it shows as submitted | |

## I can do
| Date | Task |
|---|---|
| Dec 11 | Read the scheduled-run result for S1/S2 on production with `forge logs -e production` and record the result and time in `docs/ops/S1_BLOCK_ANALYSIS.md` section 7 once the daily trigger has fired (not yet observed). If it has not fired by Dec 12, report it as a risk rather than triggering it by hand |
| Dec 11-12 | Fix any wording defect the owner finds in the second-site test (Jira key first) |
| Dec 12 | Final pass on `JUDGE_GUIDE_DRAFT.md` and `DEVPOST_FIELDS_DRAFT.md` after the bonus decision |
| Dec 15 | Re-check the rules page for changes and update `RULES_VERIFIED.md` |
| Dec 17 | Re-run `forge install list`, confirm the demo site has only production and the version is up to date |
| Dec 19 | Freeze: tag the final commit, final daily report |
| Dec 20-22 | Answer owner questions, no code changes |

## Risks
- S1/S2 stay blocked (HTTP 403) from Forge. The honest build-time wording covers this; no bypass.
- The owner tasks cluster on Dec 15-21. The video is the longest one.
