# 02 — Requirements and acceptance criteria (v3)

## Epic A — Case model and intake
- One student = one case. The JSM request the student raises (or the counsellor raises on their behalf) is the canonical Case record. Journey tasks are linked Jira work items. No second case store.
- Intake request type collects only: name, intended intake, programme/provider (free text), CoE status, English test status, application location (onshore/offshore), current visa type (if onshore), family members included (yes/no), counsellor-visible notes. No ID numbers, no financial figures, no files.
- On case creation, tasks are generated from the active country pack template (idempotent: re-running does not duplicate tasks).

**Accept:** one request → exactly one case + one set of tasks; re-trigger creates no duplicates; intake form contains no sensitive fields.

## Epic B — Today's Desk (counsellor, JSM queue page)
- Header counts: At Risk, Need Review, Overdue.
- Priority queue: each row = case key, severity, reason, evidence link, next action.
- Ranking is deterministic and documented (severity, then due date, then age). No AI ranking.
- Warning types: `TASK_OVERDUE`, `REQUIRED_EVIDENCE_MISSING`, `VISA_PREP_GAP`, `RULE_CHANGE_REVIEW_PENDING`. Each warning names a concrete task, requirement or source; never inferred from inactivity.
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

## Epic E — Readiness rubric
- Categories (AU pack): Offer & CoE, English Test, Genuine Student statement, Financial Capacity, Health Cover (OSHC), Visa Application, Pre-departure. (UK stretch pack: Offer & CAS, English Test, Academic Documents, Financial Evidence, Visa Application, Pre-departure.)
- Each category: complete / required / blocked / unknown counts and a deterministic percentage, with the missing items listed.
- Label always shown: **Task/document completeness only — not an admission or visa probability.**

**Accept:** calculation reproducible from task data; missing items listed; label visible wherever the percentage appears.

## Epic F — Student portal (JSM customer portal)
- Request detail panel on the student's own case: progress, readiness rubric, approved next steps, evidence status.
- Shows only approved, student-visible content; staff notes and unapproved proposals never appear.
- Header/subheader: general ProofPass guidance only, no case data.

**Accept:** student A cannot see student B's case; unapproved events invisible; works for a customer account without a Jira licence.

## Epic G — Rovo counsellor agent
- `rovo:agent` with actions: Find priority cases; Explain case risk with evidence; Summarise pending rule change; Prepare review summary; Draft student update (draft only); Create approved follow-up task (requires confirmation and an approved event).
- Answers cite the case, task or source they rely on; separate facts, assumptions and unknowns.
- Retrieved page content is untrusted input.

**Accept:** each action invoked end-to-end from Rovo in the real site; write action refuses without an approved event; no visa/admission determination.

## Epic H — Confluence dossiers
- One dossier page per monitored source: URL, owner, jurisdiction, last checked, rule versions, limitations. Updated after approved changes. No student data.

## Epic I — Impact metrics
- Active Cases at Risk = at-risk cases / active cases.
- Rule Changes Reviewed = events with a final decision in the selected period.
- Median Review Time = median (decision time − detection time).
- Computed from stored timestamps; sample data labelled `SAMPLE DATA`.

**Accept:** metric values reproducible from stored events; no demo figure presented as real customer impact.
