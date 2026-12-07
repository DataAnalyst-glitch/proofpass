# 14 — Jira templates and daily report

## Epic template
**Outcome:**  
**User/problem:**  
**Scope / non-scope:**  
**Success measure:**  
**Dependencies:**  
**Risks:**  
**Acceptance criteria:**  

## Story template
**As a** [role] **I want** [capability] **so that** [outcome].

Acceptance criteria:
- Given / When / Then
- Permission and privacy behaviour
- Error and empty states
- Audit/provenance behaviour
- Tests and evidence required

## Bug template
Environment, steps to reproduce, expected, actual, severity, logs/correlation ID (redacted), regression test, workaround.

## Daily report
- Date / session
- Completed: Jira key, commit/PR, tests, evidence
- In progress: Jira key, remaining acceptance criteria
- Blocked: issue, exact blocker, owner, next action
- At risk/slipping: baseline, forecast, reason
- Test summary: exact commands and pass/fail counts
- Security/privacy findings
- Decisions needed from product owner
- Next three tasks

Never mark a task complete solely because code was generated. The running behaviour and evidence must satisfy acceptance criteria.
