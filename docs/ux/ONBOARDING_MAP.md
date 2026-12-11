# Onboarding map: first run for a new consultancy (D-049)

Status: written from the code (2026-12-11). Production smoke of this path: see docs/ux/SMOKE_2026-12-11.md (if present); anything not observed is marked "unverified".

| # | Step | Who | Automated or manual |
|---|------|-----|---------------------|
| 1 | Install ProofPass on the Jira site (install link from the app owner). | Jira site admin | Manual (Atlassian install flow; the 7 scopes are consented once) |
| 2 | Create a Jira Service Management project for cases (any key, e.g. `STU`) and a Jira project for follow-up tasks (any key, e.g. `OPS`). | Jira admin | Manual (ProofPass never creates projects) |
| 3 | Open Today's Desk from the case project (Queues, then Apps). | Counsellor/admin | Manual |
| 4 | As Jira admin the Desk shows "Welcome to ProofPass: finish setup". Enter the consultancy name, pick the case project (service projects only) and the task project, keep the country pack, Save. | Jira admin | Manual form; validation and the admin check run on the server |
| 4b | In the same form, optionally set the student greeting (fixed choice), a one-line sign-off and up to 3 deadline alert days (default 14, 7, 3). The Desk shows an "Intake starts in N days" badge when a case's intake month is inside those days. | Jira admin | Manual form; validated on the server |
| 5 | If setup was saved while opened from another project, reopen the Desk from the saved case project. | Admin | Manual (the page tells you) |
| 6 | Setup checklist on the Desk shows what is done, to do, unknown. | Anyone with Desk access | Automatic (read only for non-admins) |
| 7 | No cases yet: "Load sample cases" creates 3 SAMPLE DATA requests (removable). Or raise a real request in the case project. | Agent | Manual click; creation is automatic and idempotent |
| 8 | Official sources are checked once a day by the scheduled trigger; "Check now" respects the 6 hour cooldown. Home Affairs may answer 403; ProofPass then shows the archived snapshot, never bypasses (D-019, D-042). | App | Automatic |
| 9 | Counsellor reviews a flagged case, records a decision (Confirm / Correct / Reject). Confirm creates ONE follow-up task in the task project. | Counsellor | Manual decision; task creation automatic and idempotent |
| 10 | Counsellor previews and approves a student update ("Approve & publish"). Students see only approved updates, with the consultancy name in the text. | Counsellor | Manual approval (a human approves every student-visible change) |
| 11 | Optional: open Rovo Chat and choose "ProofPass Copilot". Needs a Rovo-enabled plan. | Counsellor | Manual; ProofPass cannot check the plan or the agent list |

## Not built (v2 cut)
- A custom document checklist per consultancy (D-052 describes the design). Today every consultancy uses the pack's checklist items.

## What stays manual
- Installing the app, creating both projects, the portal request type students use, giving agents their JSM licences, Rovo plan and agent access.
- A student can only see the student panel on a real portal request they raised or were added to. Sample cases have no portal request type, so the panel cannot be tried on them.

## Server-side rules
- Setup is saved only if the caller holds the Jira ADMINISTER permission (checked with the caller's own permission, not the UI). Business name and project keys only (D-009).
- Without a saved setup the defaults `ADV` / `PPW` apply, so the demo site and its data need no migration.
- Every other Desk action refuses when opened from a project other than the saved case project.

## Evaluation (report only, no code): can the follow-up task project be removed?
Option: store the follow-up on the case itself (issue property) instead of a Jira task.
- Gains: one project less to create; no cross-project permission failure (the 400/404 path in `ensureFollowUpTask`); simpler onboarding.
- Loses: the task is a real Jira work item with an assignee, due date, board and notifications; counsellors expect to track it there. An issue property is invisible in Jira boards and JQL for users. Idempotency is already solved for tasks; a property would need a new "to do / done" UI inside ProofPass, which is new scope.
- Middle path (not built): allow the task project to be the SAME project as the case project (a sub-task or task in the service project). Needs an issue type check and a decision about queue clutter.
- Recommendation: keep the task project (now configurable) for this submission. Revisit "tasks on the case" after judging as a product decision for the owner, because it changes what a Confirm produces.
