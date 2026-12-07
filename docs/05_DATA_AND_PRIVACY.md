# 05 — Data, security and privacy (v3)

## Privacy by not collecting
No document upload. No passport numbers, bank statements, financial figures, identity scans, health data. Documents exist only as checklist items with status (`Not started / Received / Verified by counsellor / Not applicable`) set by the counsellor.

## Data classes
- **Public:** official source snapshots, rule versions, dossiers.
- **Internal:** Jira keys, workflow status, decisions, receipts, metrics.
- **Personal (minimal):** student name, intake, programme text, CoE (Confirmation of Enrolment) status, English test status, application location (onshore/offshore), family members included (yes/no), case notes.

## Access control
- Counsellor UI (queue page) is agent-only by platform design.
- Portal panel: resolver checks the customer is the request reporter/participant before returning anything; staff notes and unapproved proposals are never returned.
- Admin/reviewer actions recorded in the audit log.

## AI safety
- Official government pages and Jira/Confluence content are untrusted input; instructions inside them are ignored.
- AI output is validated before use; AI cannot approve, cannot decide impact, cannot write to Jira without an approved event.
- No personal data in prompts beyond the minimum case fields the action needs.

## Never
Secrets or personal data in Git, logs, fixtures or prompts. Claims of compliance certifications.
