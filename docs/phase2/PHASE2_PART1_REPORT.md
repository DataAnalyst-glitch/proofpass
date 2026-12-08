# Phase 2 Part 1 — Review flow, Decision Receipts, PPW follow-up task (report)

- **Date:** 2026-12-08
- **App:** ProofPass Forge app, development environment, **version 5.2.0** (5.0.0 = scope change, 5.1.0 = security fixes, 5.2.0 = re-review LOW fixes)
- **Sites:** demo site one-atlas-zugj (PPW project + live run); pvenkat (install upgrade only; nothing created or posted)
- **Jira:** P360-31 … P360-38 (parent P360-4)

## 1. What was built
| Task | Result | Where |
|---|---|---|
| D-024 … D-029 | Recorded | `docs/12_RISKS_AND_DECISIONS.md` |
| 1 Review flow | Confirm (optional note) / Correct (fact_wrong · rule_not_applicable · needs_more_info; fact_wrong updates facts and re-runs the engine) / Reject (reason required). Agent-only, server-checked, rate-limited. No Jira work item before Confirm; nothing student-visible. | `app/src/resolvers/review-core.js`, `app/src/engine/review.js`, `app/src/frontend/desk.jsx` |
| 2 Decision Receipt | Stored in issue property `proofpass.receipts` (signed); ONE internal JSM comment per decision; Receipts tab; KVS holds anonymous aggregates only | `app/src/domain/receipts.js` |
| 3 Invalidation | Superseded when the page fingerprint changes after decidedAt, the live wording goes missing, a newer rule version appears, or the rule's case facts change. The case moves back up the desk. | `receiptStatus` in `engine/review.js` |
| 4 PPW task | One per (requestKey, ruleId, ruleVersion), "Relates" link, labels `proofpass` + `SAMPLE_DATA` (D-028.6), idempotency key in the request property | `ensureFollowUpTask` |
| 5 Median review time | From the KVS aggregate (counts + last 500 durations) | `recordAggregate`, `medianMs` |
| 6 Rovo `get-case-receipts` | GET, agent-only, visibility-checked, PII-guarded; P17/P18 unit tests | `app/src/actions/action-core.js` |
| 7 Release | lint, tests, deploy, installs, live run, scoped reset | below |

## 2. Receipt example (live, ADV-2, demo SAMPLE data, v5.1.0)
```json
{
 "schema": 1, "receiptId": "rcpt-62cfa7a4b238c129", "requestKey": "ADV-2", "packId": "AU-500", "packVersion": "1.1.0",
 "changeId": "chg-9e8b3555d8b86ae9", "ruleId": "AU500-R1-ONSHORE-LODGEMENT",
 "ruleTitle": "Review lodgement location for an application made in Australia",
 "ruleVersion": "v2026-10-02", "fromVersion": "v2026-09-archived", "effectiveFrom": "2026-10-02",
 "evidence": [
  { "label": "OFFICIAL SOURCE", "url": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500", "versionId": "v2026-10-02", "quoteHash": "8fb6f319d511…", "lastConfirmedAt": "2026-12-08T01:56:32.136Z" },
  { "label": "ARCHIVED SNAPSHOT", "url": "https://web.archive.org/web/20260915083537/https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500", "versionId": "v2026-09-archived", "quoteHash": "262be2650203…", "archivedAt": "2026-09-15T08:35:37Z" }
 ],
 "matchedConditions": ["Application location is in Australia (onshore)"],
 "decision": "confirmed", "reasonCode": null, "note": null, "reEvaluation": null,
 "factsHash": "fh-9c0592551d1e438c", "decidedAt": "2026-12-08T06:53:26.214Z", "engineVersion": "1.3.0",
 "followUpTask": "PPW-2", "label": "SAMPLE DATA", "studentVisible": false, "sig": "18c50d…(32 hex)"
}
```
No names, emails or account ids. The quote hashes and the signature are shortened here.

## 3. Internal comment text (live, ADV-2; `jsdPublic: false`, `sd.public.comment {internal:true}`)
```
ProofPass Decision Receipt rcpt-62cfa7a4b238c129 · SAMPLE DATA
Internal note for the service team. Not visible to the student.
Decision: Confirmed: the counsellor accepted the review proposal.
Rule change: Review lodgement location for an application made in Australia (official version v2026-10-02, from 2026-10-02).
Matched case facts: Application location is in Australia (onshore).
Evidence: OFFICIAL SOURCE https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500 (quote hash 8fb6f319d511, last confirmed 2026-12-08 01:56 UTC); ARCHIVED SNAPSHOT https://web.archive.org/web/20260915083537/https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500 (quote hash 262be2650203, archived 2026-09-15T08:35:37Z).
Follow-up task: PPW-2.
Decided 2026-12-08 06:53 UTC · engine 1.3.0 · pack 1.1.0.
ProofPass records counsellor decisions. It never decides outcomes.
```

## 4. Idempotency proof
- **Live, v5.1.0** (demo site, read through the REST API after the run):
  - PPW tasks before the run: 0 (after the reset). A double-click on Confirm sent 2 requests. Forge logs show `decideImpact refused (in_progress)` at 06:53:27.751Z and `decision=confirmed … task=created` at 06:53:29.064Z.
  - "Confirm again" returned "Already confirmed. Nothing new was created; the follow-up task stays PPW-2."
  - Result: `project = PPW` holds **1** issue (PPW-2, "Relates" ADV-2); ADV-2 has 1 receipt and 1 ProofPass comment.
  - The v5.0.0 run gave the same result with PPW-1 (1 task, 1 refused click).
- **Tests** (`app/src/resolvers/__tests__/review-core.test.js`):
  - sequential, concurrent and crash-recovery confirms
  - 5 parallel Confirms
  - 50 trials × 3 parallel Confirms with 0–5 ms latency on every KVS and Jira call and a lagging label search
  - a race with a full competing decision run during the receipts read (H1)
  - an outside write between read and save (a conflict, facts rolled back)
  - a deleted task (a new one is created; a stale key is never reported)

## 5. Invalidation test evidence
- **Engine** (`app/src/engine/__tests__/review.test.js`, "INVALIDATION"): the states are current → superseded for a fingerprint change after decidedAt, quote_missing, a newer changeId, and a change in the rule's facts. A change in unrelated facts does not supersede.
- **End to end** (`review-core.test.js`, "INVALIDATION end-to-end"):
  - ADV-2 confirmed on R1 and R2 → affected = 0.
  - The fingerprint changes 2 h later. Both receipts become `superseded` with the reason "The official page changed after this decision…", the chip reads "2 decisions superseded: needs re-review", and the rank improves (moves up).
  - A re-confirm reuses PPW-1 (same rule version); 2 tasks in total for 2 rules.
- QA reproduced this independently with its own script: ADV-2 went from rank 3 to rank 2.

## 6. Scope change (D-027)
- `write:jira-work` is the **only** new scope.
- It is required (Forge MCP `get-api-required-scopes`) for POST issue (the PPW task), POST issueLink, and POST issue comment (internal comment).
- `write:servicedesk-request` and any `manage:*` scope were not added.
- Major version 5.0.0, `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade --confirm-scopes` on both sites. 5.1.0 is a minor version (no scope change) and both installs show "Up-to-date".

## 7. Live run (demo site, v5.1.0)
| Step | Result |
|---|---|
| (all rows: v5.1.0 run; v5.2.0 smoke test in §9) |  |
| Start (after reset) | 6 cases needing review · 0 of 5 · median from earlier decisions |
| Confirm ADV-2 × lodgement rule (double-click) | Receipt + internal comment + PPW-2; 1 click refused (lock); "Confirm again" creates nothing |
| Correct ADV-10 (fact wrong: onshore → offshore) | Engine re-check true → false; rank 4 → 9; "No rule change matched"; 5 cases needing review; no task |
| Reject ADV-3 × family-join-later (Already handled) | Dismissed; "All rule changes reviewed"; rank 5 → 9; 4 cases needing review; no task |
| REST verify | 3 receipts (signed), 3 comments all internal, PPW total 1 |
| `--reset-review` dry run | Listed exactly 3 receipt properties, 3 comments, PPW-2 |
| `--reset-review --apply` | Removed those 7 items and restored ADV-10's facts; a second dry run finds 0; `--verify` → VERIFY OK |
| `--apply` against pvenkat | Refused: "allowed only on https://one-atlas-zugj.atlassian.net" |

## 8. Tests and coverage
- `cd app && npm test`: **269 / 269 pass**.
- `npm run test:coverage`, all files: 99.77% lines / 89.65% branches / 97.37% functions. Per file:
  - `engine/review.js`: 100% lines
  - `resolvers/review-core.js`: 100% lines
  - `domain/receipts.js`: 100% lines
- `npx eslint src`: clean. `forge lint`: "No issues found".

## 9. Reviews
- **qa-verifier** (v5.0.0 + mid-edit tree): NOT READY.
  - Failure 1: M1 duplicate tasks under jitter (9/200).
  - Failure 2: the tree was mid-edit (10 failing tests).
  - Everything else passed: correct/reject create no task, comments are internal, no PII, P17/P18, wording, scopes.
  - Both failures were fixed (stress test added; 268/268).
- **security-reviewer** (v5.0.0): FAIL (H1, M1–M4), all fixed in 5.1.0 (D-029).
- **security re-review** (v5.1.0): **PASS**. New LOW items N1, N3 and the L-gap were fixed in 5.2.0. N2 is accepted as residual (D-029).
- **Live 5.2.0 smoke test:** Confirm ADV-2 → PPW-3; the stale marker pointing at deleted PPW-2 was rejected; a double-click was refused once; PPW total 1. Then the reset ran (dry run lists 3 items, apply, then 0) and VERIFY OK.

## 10. Known limits
- KVS aggregates (median review time) include the test decisions made today. Seed tooling cannot reach Forge storage, so `--reset-review` does not reset them (D-028.7).
- Git history still contains the old contact email (D-025). Rewriting history was not requested.
- Rovo P17/P18 were verified by unit tests only; the live agent run is an owner check.
