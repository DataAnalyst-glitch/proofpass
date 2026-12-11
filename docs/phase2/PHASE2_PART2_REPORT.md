# Phase 2 Part 2 — Human-approved student updates, metrics polish, D-031 reset (report)
Date 2026-12-08 · App v5.6.0 (Forge development) · Demo site https://one-atlas-zugj.atlassian.net · P360-39 … P360-47

## 1. What was built
| Task | Result | Where |
|---|---|---|
| Owner answers | D-028.1 confirmed, D-030 accepted, D-031 built. Decisions D-032 and the addendum are recorded | `docs/12_RISKS_AND_DECISIONS.md` |
| 1 Student update | Deterministic English and Simple English drafts come from pack templates (`studentUpdate`, validated). They use only CURRENT CONFIRMED receipts, checklist statuses and official citations, and end with the exact disclaimer. **Approve & publish**: agent-only, rate-limited, explicit in-page confirmation, server-rebuilt text, HMAC-signed `proofpass.studentUpdates`, idempotent, compare-and-set. Optional Telugu goes through `rovo.open`; it is reviewed and pasted by the counsellor, labelled, and never auto-published. **The portal panel** reads the property after the reporter/participant check and shows signed updates only. **No new scope.** | `app/src/domain/student-update.js`, `app/src/engine/student-updates.js`, `app/src/resolvers/student-core.js`, `app/src/domain/case-view.js`, `app/src/frontend/portal.jsx`, `app/src/frontend/desk.jsx` |
| 2 Metrics | Each header metric has a one-line explanation (tooltip and visible small text). D-031 **Reset demo metrics (Jira admin)**: typed confirmation, server-checked global admin, removes only SAMPLE/legacy aggregates (aggregates are split into sample and live) | `review-core.js` (`AGGREGATE_KEY`), `student-core.js` (`resetDemoMetrics`) |
| 3 Automation | Investigated: docs and a read-only, unsaved flow-builder check. Findings and recommendation are in `docs/18` (§ Phase 2 Part 2). Nothing built | `docs/18_ROVO_AGENT_HARNESS.md` |
| 4 Desk polish | Same UI Kit components and tokens throughout. Spinner while loading, an error SectionMessage, and an empty text for the new panels. Labelled RadioGroup, TextArea and Checkbox. Inputs are uncontrolled, because a controlled value dropped fast keystrokes in the live test. No PHASE or SPIKE labels in the UI; SAMPLE DATA badges are kept | `app/src/frontend/desk.jsx`, `portal.jsx` |
| 5 Golden eval | P18 updated (before and after publish), P19 and P20 added, with unit tests | `docs/18`, `docs/eval/golden_eval_results.md`, `student-core.test.js` |
| 6 Release | lint, tests, deploy, installs, live publish plus portal render, scoped reset | §3 |
| 7 Owner check | One consolidated check: 18 steps, about 25 minutes | owner check list (internal note, not included in this repository) |

## 2. What the student sees (live, ADV-2, Simple English, SAMPLE)
Portal → ADV-2 → Apps → ProofPass → **Updates from your counsellor**. The card has the lozenges "Simple English" and "SAMPLE DATA" and the line "Published 2026-12-08":
```
SAMPLE DATA.
Hello. This is about your request ADV-2.

Some official visa information changed. Your counsellor checked these changes for you:
- where you can apply from

Your checklist:
- Confirmation of Enrolment (CoE): your counsellor will check this again
- Evidence of financial capacity (if the document checklist requires it): your counsellor has it

Your counsellor will tell you what to do next. Please do not change your plans because of this message only.

Where this information comes from:
- Student visa (subclass 500): https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500 (checked 2026-12-08)

This is an update from your counsellor, not a visa decision.
```
The source line is shown as a link, and only exact citation URLs can be links. Stored property, read back through REST: 1 update `upd-f0afb23a00e23959`, `language en-simple`, `label SAMPLE DATA`, `approvedByCounsellor true`, signed, 1 citation (immi.homeaffairs.gov.au).

## 3. Live run (demo site)
| Step | Result |
|---|---|
| Deploy | 5.3.0 → 5.4.0 (draft reload, tile width) → 5.5.0 (security fixes) → 5.6.0 (uncontrolled inputs). No scope change. Installs on one-atlas-zugj and pvenkat: **Up-to-date** (`forge install list`), so `--upgrade` was not needed |
| Desk header | Three metrics with explanations; "Reset demo metrics (Jira admin)" |
| Confirm ADV-2 × lodgement rule | Receipt rcpt-994a58bed6cab280, internal note, PPW-4 |
| Student update tab | English draft labelled; Simple English switch |
| **rovo.open** | **Works in `jiraServiceManagement:queuePage`.** "Translate with ProofPass Copilot" opened the Rovo sidebar with ProofPass Copilot and the prefilled prompt. The agent returned Telugu labelled "AI-assisted translation — must be reviewed by the counsellor before publishing" and said nothing was published. The Telugu text was **not** published |
| Approve & publish (Simple English) | Confirmation step shown → "Yes, publish now" → "Published to the student (1)". Log: `publishStudentUpdate published=1 languages=en-simple` |
| Portal, non-participant (admin) | Panel does not render. Log: `getCaseView: access denied or unavailable` (No Access path) |
| Portal, participant | The admin was added as a request participant on SAMPLE ADV-2 **temporarily** (REST 200), and the panel rendered the update. Log: `getCaseView updates=1`. Participant removed right after (REST 200; participants now 0). **The reporter's own login was NOT used**: the SAMPLE customer has no password. This step is in the owner check |
| `--reset-review` | Dry run listed 1 receipt property, 1 student-update property, 1 comment and PPW-4. `--apply` removed them; a second dry run found 0/0/0/0; `--verify` returned VERIFY OK |
| D-031 reset (desk) | Typed confirmation → "Demo metrics reset (2 SAMPLE record(s) removed). Real metrics were not touched." Header: "No decisions yet" |
| Automation (read-only) | New Automation has Rovo AI → "Use agent". Using it first needs "connect Atlassian Automation to Rovo" (a consent step), so I stopped there and saved no rule |

## 4. Tests and coverage
- `cd app && npm test`: **279 / 279 pass** (pack check plus node --test).
- `npm run test:coverage`: all files 99.80 % lines / 88.33 % branches / 97.09 % functions.
  - `student-updates.js` 100 % lines
  - `student-update.js` 100 %
  - `student-core.js` 100 %
  - `case-view.js` 100 %
- `npx eslint src`: clean. `forge lint`: no issues.

## 5. Reviews
- **qa-verifier: READY.** 31-check independent script.
  - Its non-blocking notes on malformed-record overwrite and low branch coverage were fixed by the L2 fix and the new tests.
- **security-reviewer: FAIL, then PASS after fixes.**
  - H1: links outside the official citations could reach the student through a translation. Fixed on the server and in the portal.
  - M1: the personal-data screen could be bypassed by truncation, date masking and URL masking. Fixed by screening the whole text.
  - L1–L5 fixed or accepted: untrusted-text prompt rule, per-update validation and refusal to overwrite, English-only translations that must keep the key and links, signature type tag, "Jira admin" wording.
  - Remaining LOWs (accepted, docs/12 addendum): AU mobile spacing and non-ASCII digits in the shared personal-data patterns; anyone with Edit issue can block publishing on a request until an admin cleans it up.

## 6. Not done / not tested
- Rovo P18 (after), P19 and P20 have not been run in Rovo chat. Only the action outputs are verified, by tests and the QA script. They are in the owner check.
- The student's own portal login has not been tested for the published update. It was shown as a participant. This is in the owner check, steps 2 and 11.
- Customer notification e-mail on publish: roadmap (D-032.5).
- Automation "Use agent" with the Forge agent: not tested. It needs the owner to approve the Automation↔Rovo connection.
