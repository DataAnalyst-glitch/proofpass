# Release Part 1 report (2026-12-10)
1. **Completed:** RULES_VERIFIED.md (rules read in Chrome; form NOT read: "Create project" saves a project); SUBMISSION_CHECKLIST.md; honesty clean-up of docs 01-05, 07, 08, 10, 13, 15, README, JUDGE_GUIDE, VIDEO_SHOTS; first-run guard (app 5.18.0, development); PRODUCTION_PLAN.md; UK_AND_MARKETPLACE_FEASIBILITY.md; D-041.
2. **Tests:** `npm test` 290 pass / 0 fail (9 new in `domain/__tests__/setup.test.js`); `eslint src/**/*` no output; `forge lint` "No issues found".
3. **Deploy:** `forge deploy -e development` OK, 5.18.0 (minor; no manifest change). Nothing else deployed, no install, no Distribution or scope change, pvenkat untouched (except the P360 tracking comment).
4. **UI smoke (live, demo site, development install):** Desk loads; Review ADV-5 opens; "Show official wording" expands (archived vs official quotes); Student update tab shows the draft (steps 1-3). No Confirm, publish or reset was pressed. First-run message shown live by opening the Desk from project CLSD (wrong-project variant). Missing-ADV and missing-PPW variants: unit tests only.
5. **Not tested in this part:** the submission form fields, several bonus ticks, India prize eligibility (legal), the `GET /project/{key}` scope in the Forge MCP, two-install behaviour, per-installation storage and secret separation.
6. **Security/privacy:** the new endpoint reads only project existence; the setup text is server-built, no case data; a lookup failure never blocks and never leaks.
7. **Next:** owner decisions in the final report, then Part 2.
