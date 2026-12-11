# 07 — Atlassian, Forge, Rovo, MCP, Teamwork Graph (v3)

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo and `docs/12` are the source of truth for what exists.

## Products and their real role
- **JSM:** case intake, customer portal (student), queue page (counsellor).
- **Jira:** linked journey tasks and approved follow-up tasks.
- **Confluence:** source dossiers with provenance.
- **Rovo:** counsellor agent and bounded actions.
- **Forge:** the whole app, storage, scheduled monitoring.

## Modules to verify in Phase 0 (official docs, current dates)
- `jiraServiceManagement:queuePage` — agent-only page under Queues → Apps.
- `jiraServiceManagement:portalRequestDetailPanel` (or `portalRequestDetail`) with `unlicensedAccess: [customer]`.
- `jiraServiceManagement:portalHeader` / `portalSubheader`: **not built** (Roadmap).
- `rovo:agent` + `action` modules; app compatibility configured so the agent can reach Jira and Confluence data it needs.
- `rovo:mcp` (Preview): actions referenced become tools; external exposure is off by default and needs admin enablement. Optional.
- `scheduledTrigger`, Forge storage, `permissions.external.fetch` for the pack's official hosts.
- Confluence page create/update from a Jira-installed app (compatibility setting).

## Rovo actions (bounded)
As built (D-058), 6 read-only actions + 2 confirm-first write actions (draft only, never publishes, never decides). The read-only actions: get official sources, get case snapshot, draft student update, get affected cases, explain case impact, get case decision receipts.
Rovo write actions are **Roadmap, not built**: the follow-up task is created only from Today's Desk after an explicit Confirm.

## Bonus prize evidence (must be real, shown in video)
- Best Agents: real `rovo:agent` + reusable actions invoked in the demo site.
- Best MCP (optional): `rovo:mcp` tools invoked from Rovo Studio agent or an MCP client.
- Marketplace (optional): listing link or review ticket.
- Teamwork Graph: not targeted unless a useful integration works.

## MCP distinction (kept from v2)
Claude Code's hosted Atlassian Rovo MCP is a developer tool for the build Jira. The app's `rovo:mcp` module is a product runtime capability. Separate setup, permissions and documentation.

## Before claiming any integration
Install log, real invocation from the Atlassian surface, redacted request/response evidence, scope review, one failure-mode test, and real footage in the video.
