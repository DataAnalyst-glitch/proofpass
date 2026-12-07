# 07 — Atlassian, Forge, Rovo, MCP, Teamwork Graph (v3)

## Products and their real role
- **JSM:** case intake, customer portal (student), queue page (counsellor).
- **Jira:** linked journey tasks and approved follow-up tasks.
- **Confluence:** source dossiers with provenance.
- **Rovo:** counsellor agent and bounded actions.
- **Forge:** the whole app, storage, scheduled monitoring.

## Modules to verify in Phase 0 (official docs, current dates)
- `jiraServiceManagement:queuePage` — agent-only page under Queues → Apps.
- `jiraServiceManagement:portalRequestDetailPanel` (or `portalRequestDetail`) with `unlicensedAccess: [customer]`.
- `jiraServiceManagement:portalHeader` / `portalSubheader`.
- `rovo:agent` + `action` modules; app compatibility configured so the agent can reach Jira and Confluence data it needs.
- `rovo:mcp` (Preview): actions referenced become tools; external exposure is off by default and needs admin enablement. Optional.
- `scheduledTrigger`, Forge storage, `permissions.external.fetch` for the pack's official hosts.
- Confluence page create/update from a Jira-installed app (compatibility setting).

## Rovo actions (bounded)
Read-only: find priority cases; explain case risk with evidence; summarise pending rule change; prepare review summary; draft student update.
Write (confirmation + approved event required): create approved follow-up task.

## Bonus prize evidence (must be real, shown in video)
- Best Agents: real `rovo:agent` + reusable actions invoked in the demo site.
- Best MCP (optional): `rovo:mcp` tools invoked from Rovo Studio agent or an MCP client.
- Marketplace (optional): listing link or review ticket.
- Teamwork Graph: not targeted unless a useful integration works.

## MCP distinction (kept from v2)
Claude Code's hosted Atlassian Rovo MCP is a developer tool for the build Jira. The app's `rovo:mcp` module is a product runtime capability. Separate setup, permissions and documentation.

## Before claiming any integration
Install log, real invocation from the Atlassian surface, redacted request/response evidence, scope review, one failure-mode test, and real footage in the video.
