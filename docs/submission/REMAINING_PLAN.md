# Remaining plan: submit on Tue 2026-12-14 (written 2026-12-10)

Real deadline stays 2026-12-22 12:00 PT (= 2026-12-23 00:30 IST) as buffer. Feature freeze is now. **No feature work is planned after this.** Only a defect found in the checks below is fixed, each with a Jira key and a recorded decision. Bonus prize: **Best Agents** (single dropdown); MCP is the short extra paragraph. No friend pilot.

| Day | Goal |
|---|---|
| Fri Dec 11 | Owner check (15 min) and pvenkat second-site test (25 min) |
| Sat Dec 12 | Record and upload the video |
| Sun Dec 13 | Fill the Devpost form (saved, not submitted) |
| Mon Dec 14 | Final read, press Submit |

## Owner tasks (only you can do these)

### Fri Dec 11
| # | Task | Exact clicks | Time |
|---|---|---|---|
| O1 | Copy the install link | Forge console > ProofPass > **Distribution** > "Installation link" > copy icon. Paste it on the `LINK:` line of `docs/submission/INSTALL_LINK.md` (gitignored). Do not paste it anywhere else yet | 3 min |
| O2 | ~~Choose `CONTACT_EMAIL`~~ DONE 2026-12-10 (filled in judge guide and Devpost draft; nothing to do) | Pick a mailbox you will read until Feb 2027. Tell me the address; I replace the placeholder in the judge guide and Devpost draft. Or replace it yourself with Find and Replace | 2 min |
| O3 | Owner check | Follow `docs/OWNER_CHECK_QUICK.md`; fill its result table; tell me PASS/FAIL per line | 15 min |
| O4 | pvenkat second-site test | Follow `docs/submission/PVENKAT_FRESH_INSTALL_TEST.md`; report back what it asks for | 25 min |

### Sat Dec 12 (video)
| # | Task | Exact clicks | Time |
|---|---|---|---|
| O5 | Prepare the screen | Edge InPrivate window, 1920x1080, bookmarks bar hidden, one tab. Run the restore from the quick check so the demo is clean | 10 min |
| O6 | Record | Follow `docs/submission/VIDEO_SCRIPT_FINAL.md` with Xbox Game Bar (Win+G, record) or OBS. Two takes at most | 40 min |
| O7 | Upload | studio.youtube.com > Create > Upload video > title and description from the script file > Visibility **Public** > Publish. Open the link in a private window and confirm it plays and is under 5 minutes | 20 min |

### Sun Dec 13 (Devpost form)
| # | Task | Exact clicks | Time |
|---|---|---|---|
| O8 | Open the draft | devpost.com > the Codegeist 2026 project (draft id 1343507) > Edit | 2 min |
| O9 | Step 1 and 2 | Paste name, pitch, project story, Built with, video URL from `DEVPOST_FIELDS_DRAFT.md`. Thumbnail: a Desk screenshot, 3:2, no logos, no real names or emails | 20 min |
| O10 | Step 3 | Paste the install link, App ID, technology explanation, category (Apps for Specialized Industries), why this category, bonus **Best Agents - Rovo/Assignable agents**, Forge experience, AI tools used, testing instructions. Leave "Marketplace bonus URL" empty | 25 min |
| O11 | Your own answers | Submitter type and country, start date, "New" project, skills and likelihood answers, the three checkboxes (you must tick them yourself) | 10 min |
| O12 | Eligibility | Confirm India is not prohibited for prizes (RULES_VERIFIED, UNVERIFIED legal point). Skip only if you accept the risk | 10 min |
| O13 | Save | Press Save. Do **not** press Submit yet | 1 min |

### Mon Dec 14 (submit)
| # | Task | Exact clicks | Time |
|---|---|---|---|
| O14 | Final read | Read the whole draft once. Check: no install link in public text, no "live" for a blocked source, "5 rule changes", "6 GET actions" | 15 min |
| O15 | Submit | Step 4 > tick the Official Rules and Terms box > **Submit project**. Reopen the project page and check it says submitted. Tell me | 5 min |

## My tasks (Claude Code; every change gets a Jira key)
| Day | Task |
|---|---|
| Dec 11 | Fix any wording defect from O3 or O4. Read the scheduled-run result for S1/S2 on production with `forge logs -e production` and record the result and UTC time in `docs/ops/S1_BLOCK_ANALYSIS.md` section 7 once the daily trigger has fired (it had not fired by 2026-12-09 21:40 UTC). If it has not fired by Dec 12 I report it as a risk and do not trigger it by hand |
| done | `CONTACT_EMAIL` filled in; pvenkat development install removed (pvenkat is clean) |
| Dec 12 | Re-run `forge install list` (read only) and confirm the demo site still has only production |
| Dec 13 | Re-check https://codegeist2026.devpost.com/rules for changes; update `RULES_VERIFIED.md` if needed |
| Dec 14 | Stand by for questions. No code changes |

## Risks
- S1 and S2 may be blocked (HTTP 403) from Forge on some installs and some runs, and read successfully on others (seen 2026-12-11 on a test install; production was blocked on 2026-12-10 and 2026-12-11). The honest wording covers both outcomes; no bypass.
- The video is the longest task. If Dec 12 slips, Dec 13 can take the recording and Dec 14 the form, then the submission moves to Dec 15 to 16, still inside the buffer.
- A defect found on Dec 11 costs a production deploy and a re-copy of the install link (`INSTALL_LINK.md` note). Avoid unless it is a wrong claim.
