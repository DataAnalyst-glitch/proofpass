# Second-site fresh-install test on pvenkat (owner only, about 25 minutes)

Purpose: prove that a judge who has only an install link and an empty site gets a working ProofPass. Written 2026-12-10 for the owner. Claude Code does not touch pvenkat.

Site: https://pvenkat.atlassian.net (Free plan). Sign in as the site admin. The install link is in `docs/submission/INSTALL_LINK.md` (gitignored; do not paste it anywhere else).

## Starting state: clean pvenkat
On 2026-12-10, with the owner's approval, the **development** install of ProofPass (v5, Jira and Confluence) was uninstalled from pvenkat. `forge install list` afterwards (read only, from `app/`):

| Installation | Environment | Site | Products | Version | Status |
|---|---|---|---|---|---|
| b37110c1-9e84-489a-86d9-7d8bd2356bad | production | one-atlas-zugj.atlassian.net | Jira, Confluence | 2 | Up-to-date |

pvenkat has **no ProofPass install**, so step 1 is a true fresh install of production and you will see exactly one Desk and one agent. The demo site was not touched. (Your existing P360 build project on pvenkat is not affected.)

## What cannot be tested on pvenkat
- **Rovo Chat and the ProofPass Copilot agent:** the Free plan has no Rovo Chat. Skip all Rovo steps. Rovo and MCP are proven on the demo site (owner check steps 8 to 10).
- **Student view:** needs a customer-portal login and a request raised in the portal; optional and not part of this test.
- **Live source check:** it may be blocked (HTTP 403) or confirmed; either is a correct result, not a failure (see the 2026-12-11 result below).

## Result: 2026-12-11 run, PASSED (non-default keys ADVX and WORKX, version 2.8.0, production environment)
Run by the owner on pvenkat on 2026-12-11 (about 12:29 to 12:33 UTC). Evidence: Forge log lines (counts only, no personal data) and the owner's report; no screenshot is stored in the repo.

| Step | Result |
|---|---|
| Install (production install on pvenkat) with JSM project `ADVX` and Jira project `WORKX` | PASS |
| Setup (case project ADVX, task project WORKX, AU pack) > Save | PASS: "Saved" notice shown (log: `saveSetup saved caseProject=ADVX taskProject=WORKX country=AU-500`) |
| Load sample cases | PASS: 3 sample cases (log: `loadSampleCases created=3`) |
| Review a flagged case | PASS |
| Confirm, creating a follow-up task in `WORKX` | PASS (log: `decideImpact decision=confirmed … task=created comment=ok`) |
| Remove sample cases | PASS (log: `removeSampleCases removed=3 failed=0`) |
| `ADV` or `PPW` anywhere | None seen |

Official sources on this site: after **Check sources now** (log: `liveCheck trigger=manual … attempted=2 ok=2 failed=0 confirmedChanges=5`, 12:31 UTC) both sources showed **Confirmed** (fingerprints 9d6a8438cd9e and 74a8a5f131c9), not "Live check blocked". The log lines carry no site id, so the attribution to pvenkat rests on the owner's report and on the cooldown arithmetic (a run on the production site at 12:31 would have been in cooldown after its 08:47 attempt).
**Record my check:** the dialog was opened and cancelled; nothing was saved.
**Not exercised:** non-admin view, student panel, Confluence "Update Confluence page" button, Rovo (Free plan).
**What this does and does not show:** one pvenkat success on 2026-12-11 does not change production. The production install failed its scheduled checks on 2026-12-10 and 2026-12-11 (HTTP 403 for both sources). Home Affairs may block or allow automated reads, varying by site and time; the cause is unknown. Quirk seen at the end: after the sample cases were removed (zero cases) the Desk showed "5 of 5" rule changes reviewed although one decision was recorded; this is the known display quirk (docs/submission/JUDGE_GUIDE_DRAFT.md, Known limitations).

## New-consultancy path with NON-default keys (added 2026-12-11, for 2.8.0): do this instead of steps 2, 3 and 5 below
This is the path a judge takes. Use keys that are NOT ADV or PPW, for example `ADVX` for the service project and `WORKX` for the work project.
A. Install (step 1). Create a JSM project with key `ADVX` and a normal Jira project with key `WORKX`.
B. Open ADVX > Queues > Today's Desk. Expected: the welcome banner and "Set up ProofPass", and the Setup checklist.
C. Press **Set up ProofPass**. Enter a business name that is a business (for example "Test Consultancy"). Pick ADVX as case project and WORKX as task project, the AU pack, optionally a greeting, a sign-off and alert days. **Save.** Expected: "Saved. Open Today's Desk from ADVX" with a link; the checklist shows the project checks as done. As a non-admin the same page is read-only (optional check).
D. Open Today's Desk from ADVX. Press **Load sample cases**; expected fictional SAMPLE DATA cases within about 10 seconds. Then steps 6 to 9 and 11 below, with the follow-up task created in WORKX (not PPW).
E. In the sources table press **Open official page** (a new page opens), then **Record my check** and record your real result. Expected: "Manual check", never "live".
F. Optional: save a sign-off such as "Team Test" and check the student update text includes it before the disclaimer. Remove sample cases at the end.
Expected differences from the ADV/PPW path: every message that said ADV or PPW now says your keys. Report any place where ADV or PPW still appears.
UNVERIFIED until you run it: none of this has been exercised on a second site; 2.8.0 was only smoke-tested on the demo site with defaults (docs/ux/SMOKE_2_8_0.md).

## Click path (original ADV/PPW version)
1. **Install.** Open the install link in a browser signed in as pvenkat admin > choose site **pvenkat.atlassian.net** > **Get it now** / **Install** > accept the permissions (Jira required; also connect Confluence if offered). Expected: "installed" confirmation.
2. **Create the service project ADV.** Jira > **Projects > Create project** > Service management > any template (for example IT service management) > name "Advisory", **key `ADV`** (check the key in the form, edit it if it is different) > Create. Expected: project opens. On the Free plan JSM allows a few agents; you are enough.
3. **Create the work project PPW.** Projects > Create project > Software or Work management > any template > name "ProofPass tasks", **key `PPW`** > Create.
4. **Optional, Confluence button:** Confluence > Create space > name "ProofPass dossiers", **key `PPDOS`**. Skip if you do not want to test the button.
5. **Open the Desk.** Jira > ADV > **Queues** > **Today's Desk**. Expected on an empty project: "No cases yet. Try ProofPass with sample cases" and a **Load sample cases** button. If it says "ProofPass needs the demo project ADV", the key is wrong; fix the key and reload.
6. **Press Load sample cases.** Expected: a success message; after a few seconds (up to about 10) the Desk lists **3 sample cases** labelled SAMPLE DATA. If nothing appears, wait 10 seconds and reload once.
7. **Check the flags.** Expected: at least one case shows a rank and "Affected by N unreviewed rule changes", and the header shows a number under "Cases needing review" and "0 of 5 Rule changes reviewed". The sources table shows **Live check blocked** and the sentence "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check." It never says "live" for the sources and offers **Open official page**.
8. **Why this case is flagged.** Press **Review** on the top case. Expected: the box "Why this case is flagged" at the top of the case window with a plain reason and a "Next:" line; in the Rule changes tab the rule change title, official wording collapsed, the build-time sentence, and the choice **Confirm**, **Correct** or **Reject** (buttons Confirm, Record correction, Reject).
9. **(Optional) Confirm.** Choose Confirm on one change. Expected: green message with a receipt id and a task PPW-n created in project PPW. If PPW is missing you get a refusal and nothing is recorded.
10. **(Optional) Confluence.** Press **Update Confluence page**. Expected: a dossier page in space PPDOS, or a clear "space not found" message if you skipped step 4.
11. **Remove sample cases.** Desk > **Remove sample cases** (it shows next to the sample count) > **Yes, delete them**. Expected: the 3 sample requests disappear; a message says how many were removed; anything you created yourself is untouched. Then (optional) delete the PPW task from step 9.

## What a pass looks like
Steps 1 to 8 and 11 work with no error screen, the 3 sample cases appear within 10 seconds after one press and disappear after Remove, nothing says "live" for a blocked source, and no real name or email appears anywhere.

## Report back to Claude Code (copy this, fill it in)
- Steps 1 to 11: PASS / FAIL / skipped, one line each, with the exact text of any error.
- How many seconds did the sample cases take to appear?
- Did the Desk in step 7 show the build-time sentence exactly as above?
- Anything confusing that a judge would trip over (wording, missing step).
