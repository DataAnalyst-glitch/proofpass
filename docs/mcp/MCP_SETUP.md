# ProofPass MCP setup (Option A, read-only)

ProofPass exposes one tool through the Atlassian MCP server (`rovo:mcp` module `proofpass-mcp`, "ProofPass Official Sources"): **get-official-sources**. It is an extra; the primary bonus entry stays Best Agents (D-035).

**Status of the live proof: see "Connection proof" at the end. Do not treat the tool as demonstrated until that section holds a real result.**

## What the tool returns
Status of the official Australian Student visa (subclass 500) sources that ProofPass tracks, from the last stored check. Per source: source id, title, official URL, HTTP status of the last check, short content hash, last check time, last confirmed time, stale flag, live-check-failed flag and failure reason. Input: optional `pack` (only `AU-500`).

## What it deliberately does NOT expose, and why
- **No case data** (this includes the universities a counsellor records; those reach the agent's actions, not this tool): no request keys, statuses, checklist state, notes, decisions, affected-case lists or student updates. Those actions (`get-case-snapshot`, `get-affected-cases`, `explain-case-impact`, `get-case-receipts`, `draft-student-update`) are NOT in the `tools` list.
- **No names, emails or account IDs**; the action never calls Jira and reads only stored source state.
- **Why:** MCP clients are third-party agents outside the counsellor desk. D-009 (no personal data outside Jira) and "students see only what a counsellor approved" mean case data must not leave ProofPass through a third-party client. Official source status is public information.
- Read-only: it writes nothing and sends nothing.

## Admin switch (once per site)
Done on the demo site. External MCP exposure is off by default.
1. https://admin.atlassian.com, select the organization, **Apps > Sites**, pick the site.
2. Site settings > **Connected apps** > **View app details** on ProofPass.
3. Scroll to **Tools**. "Expose tools to MCP-compatible apps" shows *Disabled*. Click **Enable tools**, then confirm **Enable**. It now shows *Enabled*.
Note: Atlassian's wording on that page says enabling lets MCP apps use the app's tools "to perform any action the app is capable of, on behalf of users". The module's `tools` list is what is exposed (one read-only tool); the manifest holds no other `rovo:mcp` tools.

## Connect from an MCP client (judges)
Endpoint: `https://mcp.atlassian.com/forge/<appId>`, where `<appId>` is the UUID in the manifest `app.id`: `d6096dee-2356-4cb9-8dd5-cf091e5756f5`.

Claude Code:
```
claude mcp add --transport http proofpass-forge https://mcp.atlassian.com/forge/d6096dee-2356-4cb9-8dd5-cf091e5756f5
```
Then in a Claude Code session run `/mcp`, choose `proofpass-forge`, **Authenticate**. A browser opens the Atlassian OAuth consent page: sign in, choose the site where ProofPass is installed and where an admin enabled tools, review scopes and tools, **Approve**. Then ask: "Use get-official-sources to list the tracked AU Student visa sources and say if any is stale."

Prerequisites: ProofPass installed on the site, a site admin has enabled tools (above), and the user has an Atlassian account on that site. The tool works as the signed-in user.

## Connection proof
Verified 2026-12-09: Claude Code connected to `proofpass-forge` via OAuth (`/mcp` reported "Signed in and connected"), and the `get-official-sources` tool was called with `pack: AU-500`. Sanitised result (no tokens, no account data; the tool returns only public source status):

| Source | Title | HTTP status | Last checked (UTC) | Hash | Stale | Live check |
|---|---|---|---|---|---|---|
| AU500-S1 | Student visa (subclass 500) | 200 | 2026-12-08 01:56 | none | no | FAILED: "blocked by the site, HTTP 403" |
| AU500-S2 | Changes to student visa application rules (500, 590) | 200 | 2026-12-08 23:21 | 74a8a5f131c9 | no | ok |

Stale threshold: 7 days. Result: **no source is stale.** Caveat: AU500-S1's latest live check was blocked (HTTP 403), so it has no content hash and its "confirmed" time is not backed by a fresh content check; Known limitation: treat it as not confirmed until a live check succeeds.

## Production install (2026-12-10)
- ProofPass **production 2.x** is installed on the demo site (Jira + Confluence), next to the development install. The admin switch was **enabled for the production install** the same way (admin.atlassian.com > one-atlas-zugj > Sites > Connected apps > ProofPass (the row without [dev]) > Tools > Enable tools > Enable). It shows *Enabled*. The only tool exposed is the read-only get-official-sources.
- Endpoint is the same URL for both environments (`https://mcp.atlassian.com/forge/d6096dee-2356-4cb9-8dd5-cf091e5756f5`). Claude Code currently lists only `get-official-sources_development`, because that is what it cached when it authenticated.
- **Production proof passed on 2026-12-10:** on the production install, Claude Code lists `mcp__proofpass-forge__get-official-sources` (no `_development` suffix) and the call returns the build-time capture labels, with the blocked live check (HTTP 403) and the last confirmed time kept separate. Details: row 8 of docs/phase2/RELEASE_PART2B_REPORT.md and docs/12_RISKS_AND_DECISIONS.md.
- The two agent write actions (D-058) are not exposed through this MCP tool; it remains read-only and lists only `get-official-sources`.
