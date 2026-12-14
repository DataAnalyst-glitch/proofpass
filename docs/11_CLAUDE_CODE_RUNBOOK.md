# 11 — Claude Code runbook

## Setup
1. Install/update Claude Code using its official current instructions.
2. Open the project root and read `CLAUDE.md`.
3. Connect Atlassian hosted MCP using the currently documented OAuth flow; verify the current endpoint in official docs.
4. Confirm the authenticated account has only required Jira/Confluence permissions.
5. Create/verify build Jira project and board; confirm project key and workflow.
6. Add project-level environment variables via secret manager/local ignored env file; never commit secrets.

## First Claude Code prompt
“Read CLAUDE.md, AGENTS.md and every document in docs/. Inspect this repository and current Git state. Do not code yet. Verify the current Codegeist rules and official Atlassian Forge/Rovo/MCP documentation. Create a Phase 0 feasibility report and a Jira build backlog with epics, stories, acceptance criteria, dependencies, estimates and risks. Use the connected Jira MCP only after confirming the target site/project. Do not claim any Jira action unless it succeeds. Report blockers and ask for approval before implementation.”

## Implementation prompt template
“Work only on one build-tracker issue (for example BUILD-XXX). First restate acceptance criteria and dependencies. Inspect relevant code. Add/adjust tests first. Implement the smallest safe change. Run targeted tests and relevant full checks. Review privacy/security implications. Provide changed files, test commands/results, residual risks and evidence. Update Jira with actual status and evidence only if the tool confirms success. Do not mark Done unless Definition of Done is met.”

## Daily close prompt
“Reconcile repository and Jira. Report completed/in-progress/blocked/at-risk/slipping issues, exact tests and results, commits/PRs, risks, decisions needed, and next three tasks. Do not infer Jira status from local code.”

## Human approval required
- Scope changes and prioritisation trade-offs
- Data collection/retention changes
- New external integrations/scopes
- Student-facing official-rule notifications
- Jira writes or outbound communications beyond approved workflow
- Production deployment, public release and submission

## If MCP or Jira is unavailable
Record `BLOCKED` with exact error and timestamp. Do not fabricate a Jira board or pretend a local markdown file is live Jira. Continue only with a clearly labelled local backlog if owner approves.
