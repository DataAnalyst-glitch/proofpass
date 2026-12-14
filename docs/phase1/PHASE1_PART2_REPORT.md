# Phase 1 Part 2 report — ProofPass (2026-12-08)

**Release:** app version 4.8.0 on the development environment, installed on the demo site (PRIMARY) and on the build site; both are "already at the latest version". The package is 0.5.0.
**Verdicts:** qa-verifier **READY** (6/6 PASS) · security-reviewer **PASS** (0 CRITICAL/HIGH; 1 MEDIUM fixed; LOWs in D-023).
**Phase 2 was not started:** no Confirm/Correct/Reject, Decision Receipt, Jira task or student update. No Jira issue is created or edited, except the proofpass.case issue property.

## 1. What was built
| the build tracker | What | Evidence |
|---|---|---|
| build task 17 | Every desk resolver (getDesk, checkNow, saveCaseFacts, saveChecklistItem, writeDossier) checks as the user that the caller is a `SERVICEDESK_AGENT` + `BROWSE_PROJECTS` of the context project, and fails closed. Fixed-window rate limits: 20 case writes/min, 3 dossier writes/min. 6 h cooldown on checks. | `domain/guard.js`, `resolvers/desk-core.js`; tests `guard.test.js`, `desk-core.test.js` |
| build task 20 / D-019 | Live check: one daily scheduledTrigger, plus Check now for agents only outside the cooldown. One attempt per source with no retry, and the attempt is claimed before fetching. The User-Agent is honest: `ProofPass/0.5.0 (+contact)`. On a 403, challenge or timeout, the last confirmed result is kept and labelled. | `resolvers/live-check.js`; `live-check.test.js`; **live:** a real 403 at 02:47Z → "Last confirmed 2026-12-08 01:56 UTC (by the earlier impact check) · live check failed (blocked by the site, HTTP 403)" |
| build task 26 / D-020 | `includesFamily` is split into `includesFamilyNow` (R4) and `familyJoinLater` (R5). Legacy values are migrated only through the pack map, never guessed. | pack 1.1.0; seed `--expected` VERIFY OK on the demo site, expected == actual, 0 mismatches (qa) |
| build task 27 | Evidence checklist: 6 items, each with an S1 verbatim quote. Status is stored in `proofpass.case` (no files, no document contents). `re_verify` is derived. | `engine/checklist.js`; `checklist.test.js` |
| build task 28 | Today's Desk v1: metrics, a ranked list with why-ranked chips, a case modal (facts form, checklist, impacts with ARCHIVED SNAPSHOT / OFFICIAL SOURCE), a sources panel, and empty/loading/error states. Works with the keyboard. | `frontend/desk.jsx`, `domain/desk-model.js`; checked live in Chrome |
| build task 29 | Rovo GET actions `get-affected-cases` and `explain-case-impact` (agent-only, no PII). Plain-language prompt. Golden prompts P14–P16. | `actions/action-core.js`; `action-core.test.js`; docs/18 |
| build task 15 | The Confluence dossier gets a new version only when its content signature changes. It includes the rules table with quotes. | **live:** "Dossier created (version 1)", then "Dossier unchanged (version 1)" |
| build task 19 | Injected tests for the action wrapper and the desk resolvers. | `action-core.test.js`, `desk-core.test.js` |
| build task 30 | Release: lint, coverage, deploy, upgrade, docs, this report. | §5–§7 |

## 2. Ranked desk (live, demo site, 4.8.0)
Metrics: **6** cases at risk · **5** rule changes awaiting review · **5** items to re-verify.
Ranking order: affected by an unreviewed change → items to re-verify → soonest intake → missing facts → key.
| # | Case | Why ranked (chips) |
|---|---|---|
| 1 | ADV-5 | Affected by 4 unreviewed rule changes · 2 items to re-verify · Intake Jul 2027 · Needs counsellor confirmation |
| 2 | ADV-2 | Affected by 2 · 1 item to re-verify · Intake Feb 2027 |
| 3 | ADV-4 | Affected by 2 · 1 item to re-verify · Intake Feb 2027 · Needs counsellor confirmation |
| 4 | ADV-10 | Affected by 1 · Intake Jul 2027 · 1 fact missing |
| 5 | ADV-3 | Affected by 1 · Intake Jul 2027 · Needs counsellor confirmation |
| 6 | ADV-6 | 1 item to re-verify · Intake Jul 2027 |
| 7 | ADV-7 | Intake Feb 2027 · 1 fact missing · Cannot tell yet |
| 8 | ADV-1 | Intake Feb 2027 |
| 9 | ADV-9 | Intake Feb 2027 |
| 10 | ADV-8 | Intake not recorded · 6 facts missing · Cannot tell yet |

Live interaction check: I re-verified the ADV-6 CoE with the keyboard (Select, type, Enter). ADV-6 moved from rank 6 to rank 9, and the metrics changed to 5/5/4. I then restored the SAMPLE state with `node tools/seed-demo.mjs`: 1 property restored, VERIFY OK, and a re-run created 0.

## 3. Evidence checklist (S1 = Student visa (subclass 500), OFFICIAL SOURCE)
| Item | Source quote (first 80 chars) | Verified ✓ |
|---|---|---|
| Confirmation of Enrolment (CoE) | be enrolled in a course of study in Australia and hold a valid Confirmation of E | ✓ |
| English language test evidence (if required) | If you need to provide evidence of your English language skills, you must prove | ✓ |
| Evidence of financial capacity (if the document checklist requires it) | If the document checklist requires you to give evidence of your financial capaci | ✓ |
| Overseas Student Health Cover (OSHC) | You and your family members must have and maintain adequate health insurance for | ✓ |
| Genuine Student responses | We will ask you to provide a response, in English, to a set of questions in your | ✓ |
| Health examinations (if required) | If you did not have health examinations before you applied, check ImmiAccount to | ✓ |

✓ means the quote was found word-for-word in the stored live snapshot, both by `build-pack --check` (21/21 quotes) and independently by qa-verifier.
Statuses are not_started, collected, or verified_by_counsellor (with server time).
An item is `re_verify` when, after the verified date:
- a rule change on its source takes effect, or
- the page fingerprint changes, or
- its own quote goes missing.

## 4. Golden eval additions (expected values come from the action outputs and are asserted by unit tests; the LLM wording is checked in the owner check)
| # | Prompt | Expected |
|---|---|---|
| P14 | Who is affected by the 2 October 2026 Student visa rule change? | 5 changes. **Needs counsellor review:** ADV-2, ADV-3, ADV-4, ADV-5, ADV-10. **Cannot tell yet:** ADV-7 (application location), ADV-8 (family plans). Archived and official quotes are cited. |
| P15 | Why is ADV-5 flagged on Today's Desk? | Rank 1, 4 rule changes. Family joining later **needs counsellor confirmation**. CoE and Genuine Student need re-verifying (verified 20 Sep, before the 2 Oct change). |
| P16 | What about ADV-7? Is it affected? | **Cannot tell yet**: the application location is not recorded. No guess. |

## 5. Tests and gates
- `npm test`: **240/240 pass**. eslint is clean. `forge lint`: No issues found. `build-pack --check`: OK, 21 quotes.
- Coverage: **all engine files ≥ 99% lines**:
  - case 99.07, pack 99.38
  - changes, checklist, conditions, evidence, explain, impact, index, text: 100
  - all included files: 99.70% lines, 91.77% branches
- Not tested live: P14–P16 in Rovo chat (owner check), and the scheduled trigger's next daily run (it has run once so far: `liveCheck trigger=scheduled … failed=2` at 02:40Z, a 403).

## 6. Versions and deploys
- 4.4.0: Desk v1 + D-019/D-020.
- 4.5.0: UI fixes.
- 4.6.0: same-day re-verify events merged.
- 4.7.0: migrated last-confirmed time kept after a failed check, found live.
- 4.8.0: security fixes.

All were deployed to development. `install --upgrade` on both sites reports the latest version, with no major-version change.

## 7. Scopes
**No new scopes.** `GET /rest/api/3/mypermissions` (agent check) is covered by the existing `read:jira-work` (verified with forge MCP get-api-required-scopes). D-021 accepts the Beta scope `write:issue.property:jira`. New modules: 1 scheduledTrigger (daily), 2 GET actions.

## 8. Security / privacy
- KVS holds public data only: source states, claims, rule versions, change events and rate counters. It holds no case keys and no account ids.
- Logs contain counts only.
- D-009 wording holds: "needs counsellor review" is used, and no outcome words.
- The ads-mcp `ads_search_tokens` call timed out after 300 s, so the design tokens were validated with `forge lint` instead.
- The User-Agent contact email is committed in code, as D-019 requires. Use a role alias before a public release (D-023 LOW-7).

## 9. Blocked / at risk
- **Home Affairs returns HTTP 403** to Forge egress, at 02:04Z (Part 1), 02:40Z (scheduled) and 02:47Z (manual). Per the stop rule, the last confirmed result is used and labelled, with no retry. The scheduled trigger will try again daily. **Not blocking** the demo, because the desk and engine use the last confirmed ChangeEvents.
- `Cases at risk` label: the security reviewer suggests "Cases needing review". **Owner decision.**
- build task 13 and build task 25 are still In Progress from earlier phases. They need their owner checks.

## 10. Commits
- `cf57353`: build task 17, 20, 26, 27, 28, 29, 15, 19
- `0d870f6`: build task 20, 27, 28, 29, 30 (live fixes + docs)
- One final commit: build task 17, build task 20, build task 30 (security fixes, D-023, this report)
