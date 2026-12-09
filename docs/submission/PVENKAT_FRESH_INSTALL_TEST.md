# Second-site fresh-install test on pvenkat (owner only, about 25 minutes)

Purpose: prove that a judge who has only an install link and an empty site gets a working ProofPass. Written 2026-12-10 for the owner. Claude Code does not touch pvenkat.

Site: https://pvenkat.atlassian.net (Free plan). Sign in as the site admin. The install link is in `docs/submission/INSTALL_LINK.md` (gitignored; do not paste it anywhere else).

## Read first: pvenkat already has the development install (v5)
`forge install list` (2026-12-10) shows ProofPass **development v5** on pvenkat. The install link installs the **production** version, so after step 1 the site will have two ProofPass installs. You will then see two "Today's Desk" entries and two Rovo agents named ProofPass Copilot (known two-installs effect, D-044).
- **Easiest:** accept it and use the Desk that shows the SAMPLE DATA wording and the **Load sample cases** button on an empty project (the older development Desk may look different, for example no sample button).
- **Cleaner (optional, your command, not mine):** in the repo run `cd app` then `forge uninstall` and choose pvenkat and development. This removes development data on pvenkat only. Do it only if you do not need pvenkat's development install.
Tell me which you chose.

## What cannot be tested on pvenkat
- **Rovo Chat and the ProofPass Copilot agent:** the Free plan has no Rovo Chat. Skip all Rovo steps. Rovo and MCP are proven on the demo site (owner check steps 8 to 10).
- **Student view:** needs a customer-portal login and a request raised in the portal; optional and not part of this test.
- **Live source check:** it will be blocked (HTTP 403) here too; that is the expected result, not a failure.

## Click path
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
- Which Desk did you use (production only, or production plus development)?
- Steps 1 to 11: PASS / FAIL / skipped, one line each, with the exact text of any error.
- How many seconds did the sample cases take to appear?
- Did the Desk in step 7 show the build-time sentence exactly as above?
- Anything confusing that a judge would trip over (wording, missing step).
