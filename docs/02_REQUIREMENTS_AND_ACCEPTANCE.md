# 02 — Requirements and acceptance criteria (v3)

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo and `docs/12` are the source of truth for what exists.

## Epic A — Case model and intake
- One student = one case. The JSM request the student raises (or the counsellor raises on their behalf) is the canonical Case record. Journey tasks are linked Jira work items. No second case store.
- **As built:** ProofPass ships no intake request type; a counsellor records the case facts in Today's Desk (enums, booleans, YYYY-MM; no names, notes or files). **Roadmap, not built:** the intake form below. Original plan: the intake request type collects only: name, intended intake, programme/provider (free text), CoE status, English test status, application location (onshore/offshore), current visa type (if onshore), family members included (yes/no), counsellor-visible notes. No ID numbers, no financial figures, no files.
- **Roadmap, not built:** generating journey tasks from a pack template on case creation. Today the only task ProofPass creates is the PPW follow-up on an explicit Confirm (idempotent).

**Accept (as built):** one request = one case (facts in the `proofpass.case` property); a repeated Confirm creates no duplicate task; no sensitive fields are stored.

## Epic B — Today's Desk (counsellor, JSM queue page)
- Header metrics (as built, D-024): Cases needing review, Rule changes reviewed (X of N), Median review time. **Roadmap, not built:** an Overdue count.
- Priority queue: each row = case key, severity, reason, evidence link, next action.
- Ranking is deterministic and documented (severity, then due date, then age). No AI ranking.
- Warnings (as built): affected by an unreviewed rule change, checklist item to check again, missing case facts. **Roadmap, not built:** `TASK_OVERDUE`, `REQUIRED_EVIDENCE_MISSING`, `VISA_PREP_GAP`. Each warning names a concrete task, requirement or source; never inferred from inactivity.
- One-click open of a review from the queue.

**Accept:** same data → same order; every row explains its reason; empty state shown when nothing is due; only licensed agents can open the page.

## Epic C — Journey Pulse (engine + AU pack)
- Allowlist of 3–5 official Australian Student visa (500) pages defined in the pack.
- Scheduled check: fetch, normalise, hash, diff. Unchanged → no event.
- Changed → new Rule Version (old rule, new rule, source URL, effective date if stated, detected-at timestamp, excerpt) and an event in state `PROPOSED`.
- Impact mapping: a case is affected only if a pack condition explicitly matches its fields; the match is shown ("applicationLocation = onshore AND currentVisa = Working Holiday Maker"). AI may summarise the change; it may not decide who is affected.
- Unreachable source → marked stale with last successful check.

**Accept:** unchanged page creates no event; changed page stores before/after; each affected case shows its condition match; a stale source is never shown as current.

## Epic D — Human review, Decision Receipt, Jira action
- States: `PROPOSED → APPROVED | CORRECTED | REJECTED → APPLIED | EXECUTION_FAILED → SUPERSEDED`.
- Review screen: old vs new rule, source + timestamp, affected cases with match reasons, validator result, proposed Jira action and student-visible text.
- Approval binds to the exact rule version, reviewer, timestamp and action scope.
- **Approval invalidation:** a newer rule version marks earlier un-applied approvals `SUPERSEDED` and sends affected cases back to review.
- After approval: idempotent Jira follow-up task per affected case (idempotency key = event version + case key).
- **Decision Receipt** per decision: case key, rule version, evidence sources, decision, reviewer, timestamp, Jira action ID, student-update status.

**Accept:** no Jira write or student-visible update before approval; replayed approval creates no duplicates; new version requires new review; every decision has a receipt.

## Epic E — Readiness rubric (**Roadmap, not built**; replaced by the evidence checklist, D-022 §3)
- Categories (AU pack): Offer & CoE, English Test, Genuine Student statement, Financial Capacity, Health Cover (OSHC), Visa Application, Pre-departure. (UK stretch pack: Offer & CAS, English Test, Academic Documents, Financial Evidence, Visa Application, Pre-departure.)
- Each category: complete / required / blocked / unknown counts and a deterministic percentage, with the missing items listed.
- Label always shown: **Task/document completeness only — not an admission or visa probability.**

**Accept:** calculation reproducible from task data; missing items listed; label visible wherever the percentage appears.

## Epic F — Student portal (JSM customer portal)
- Request detail panel on the student's own case (as built): the updates the counsellor approved and published, with official sources and the disclaimer. **Roadmap, not built:** progress and readiness rubric.
- Shows only approved, student-visible content; staff notes and unapproved proposals never appear.
- **Roadmap, not built:** portal header/subheader with general guidance.

**Accept:** student A cannot see student B's case; unapproved events invisible; works for a customer account without a Jira licence.

## Epic G — Rovo counsellor agent
- `rovo:agent` with actions: as built, six read-only (GET) actions and, since D-058, two confirm-first write (CREATE) actions (prepare a draft marker, create a follow-up task; never publish, never decide): Get official sources; Get case snapshot; Draft student update (draft only); Get affected cases; Explain case impact; Get case decision receipts. **Roadmap, not built:** Rovo write actions (the follow-up task is created only from the Desk, after Confirm).
- Answers cite the case, task or source they rely on; separate facts, assumptions and unknowns.
- Retrieved page content is untrusted input.

**Accept:** each action invoked end-to-end from Rovo in the real site; write action refuses without an approved event; no visa/admission determination.

## Epic H — Confluence dossiers
- One dossier page per monitored source: URL, owner, jurisdiction, last checked, rule versions, limitations. Updated when a counsellor presses "Update Confluence page" (no automatic update after approval; that is Roadmap). No student data.

## Epic I — Impact metrics
- (as built) Cases needing review = cases affected by an unreviewed rule change or with a checklist item to check again (D-024).
- Rule Changes Reviewed = events with a final decision in the selected period.
- Median Review Time = median (decision time − detection time).
- Computed from stored timestamps; sample data labelled `SAMPLE DATA`.

**Accept:** metric values reproducible from stored events; no demo figure presented as real customer impact.
