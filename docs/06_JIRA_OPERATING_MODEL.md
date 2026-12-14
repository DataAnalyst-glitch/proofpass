# 06 — Jira operating model

## Two distinct Jira workspaces
1. **Build project** (suggested key `the build tracker`): Claude Code engineering backlog, epics, stories, bugs, spikes, release gates. This tracks product development.
2. **Runtime JSM service project** (suggested key `ADV`): one request per student case + linked journey tasks. Never mix build tasks with student work.

## Build board
Columns/statuses: To Do → In Progress → In Review → Done; Blocked is an explicit status or flag. Track At Risk and Slipping with labels/fields and daily report.

## Issue types
Epic, Story, Task, Spike, Bug, Security Finding, Release Gate.

## Required issue fields
Summary, problem/value, acceptance criteria, owner, priority, estimate, dependencies, target milestone, risk, test evidence, PR/commit, decision references.

## Workflow invariants
- Every code change maps to Jira issue(s).
- No acceptance criteria, no implementation.
- No tests/evidence, no Done.
- Blockers have owner and next action.
- Changes to locked scope require decision record and product-owner approval.
- Do not report board status unless confirmed from Jira.

## Runtime student task fields
Task title, student/resource reference, owner, status, due date, dependency, non-sensitive evidence metadata, completion criteria, jurisdiction, source references, review state, last verified time. Sensitive document contents stay outside Jira.

## Suggested labels
`phase-0`, `journey`, `evidence`, `journey-pulse`, `human-review`, `rovo`, `security`, `privacy`, `demo`, `blocked`, `at-risk`, `slipping`.
