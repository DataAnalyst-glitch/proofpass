# R1: the student-500 page is blocked: what is live, what is build-time (Part 2A, D-042)

## 3a. Does live S2 carry verbatim text for each of the five S1 rules? **No.**
S2 is the Home Affairs "changes to Student visa application rules" page (AU500-S2, readable by the app: HTTP 200). It announces the 2 October 2026 changes at topic level. It does not contain the sentences that the five rule versions quote from S1 (the student-500 page). The stored capture (`app/packs/evidence/AU500-S2-live.txt`) was compared with each S1 quote; no rule has an S2 sentence with the same wording. S2 is stored only as `corroboration` of R1, never as the rule's evidence.

| Rule | S1 quote re-found in S2 text? | Re-basing on S2 possible? |
|---|---|---|
| R1 lodgement location | no (topic-level sentence only) | no |
| R2 further Student visa onshore | no | no |
| R3 current visa list | no | no |
| R4 include family | no | no |
| R5 subsequent entrants | no | no |

## 3b. Options (stop and report, as instructed; nothing re-based)
- **A. Re-base on S2 topic sentences.** Needs a new quote per rule, a new quote hash, a pack version bump (1.1.0 to 1.2.0), and changes the wording shown to counsellors. The S2 sentences are less specific than the S1 rule text, so the rules would say less. Not done: the owner said quotes, hashes and pack evidence stay unchanged.
- **B. Two sources per rule (engine change).** Rejected: engine change, outside the time box.
- **C. Labelled build-time capture (implemented, D-042).** Pack evidence stays exactly as is.

## 3c. What was implemented (small, backwards compatible, no pack change, no pack version bump)
- `loadEngineState` (app/src/resolvers/live-check.js): for a rule whose source has **never been confirmed live**, whose latest live check **failed or was blocked**, and that has no stored confirmed change, the existing `detectChanges` is run on the pack's own evidence. The change gets `basis: "build-time capture"`, `lastConfirmedAt: null`, `buildTimeCapturedAt: <pack capturedAt>`. Nothing is written to storage, so the first successful live check replaces it automatically.
- **Never applied** before any check was attempted (a fresh install flags nothing until Check sources now or the daily trigger has run once), and never when a live confirmation exists.
- Exact wording everywhere: **"Verified from the official page at build time on 2026-12-08; the live check is blocked by the site"** (helper `app/src/domain/build-time.js`).

| Surface | What it shows for a build-time change |
|---|---|
| Desk source row | the sentence above plus "This is not a live check."; lozenge stays "Live check blocked" |
| Case window, official wording line | the sentence above (instead of "Official source last confirmed ...") |
| Decision receipt (internal note, and the Decisions tab link) | "build-time capture of the official page; the live check was blocked by the site"; no "last confirmed" |
| Rovo agent / MCP source output | label "OFFICIAL SOURCE – build-time capture (live check blocked by the site)", `lastConfirmed: null`, `buildTimeCapture {basis, capturedAt, text}` |
| Agent affected-cases output | `lastConfirmedOnLivePage: null`, `basis: "build-time capture"`, `verification: <sentence>` |
| Student draft text | "(verified from the official page at build time on 2026-12-08)" instead of "(last confirmed ...)" |
| Engine (one regex) | `screenStudentText` also accepts that exact parenthesised form; any other date is still refused |

D-039 labels are unchanged for live-confirmed sources.

## 3d. Which rules are live-verified? (for the judge guide)
- **Live-verified through S2:** none of the five rules (3a).
- **Build-time capture:** all five rules (R1 to R5), as long as the student-500 page (S1) is blocked and has never been read live by that installation. Verified from the official page at build time on 2026-12-08, quotes and hashes unchanged.
- **Live-verified through S1:** all five, but only on an installation where the student-500 page answers the app's live check (the demo site had one successful read on 2026-12-08; it now answers HTTP 403).
- The changes page S2 is live-checked (HTTP 200) and is shown as a live confirmation.

## Tests
`app/src/resolvers/__tests__/build-time.test.js` (fresh storage + S1 blocked + S2 ok: five changes, basis, no live time, labels on Desk, agent output and student text), `student-core.test.js` end-to-end test (confirm, receipt, draft, publish), updated `action-core.test.js`.
