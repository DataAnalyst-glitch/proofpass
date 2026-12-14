# Phase 0 GO / NO-GO (docs/08 kill criteria)

**Date:** 2026-12-08. **Primary site:** the demo site (D-013 FINAL). **App:** development v3.4.0.

| # | Kill criterion (docs/08) | Result | Evidence | If it had failed |
|---|---|---|---|---|
| 1 | Forge app installs on JSM + Jira site | **PASS** | Installed on the build site (22d0ac73…) and on the demo site (e51131a2…), Jira + Confluence, Up-to-date (`forge install list`). Part 1 report | Stop |
| 2 | `queuePage` renders, reads JSM requests | **PASS** (the build site); demo-site render **to confirm in D** | OWNER CHECK 1 (Today's Desk showed the ADV-1 row). On the demo site the desk's exact JQL returns ADV-1/ADV-2; resolver is context-driven | `jira:projectPage` |
| 3 | Portal request panel visible to a customer, scoped to own request | **PASS** | OWNER CHECK 2 (owner sees own ADV-1 panel); OWNER CHECK A (student2: ADV-2 panel only, ADV-1 = JSM No Access); unit test "non-participant gets nothing"; fails closed | Public JSM comment |
| 4 | Forge fetch of one Home Affairs page + hash | **PASS** | OWNER CHECK B: S1 8f5c1e0d67fc / S2 7c4fe0af630f stable across two checks; egress immi.homeaffairs.gov.au only. Blocked/empty pages now flagged `check_failed` (v3.4.0) | Manual check with archived snapshot |
| 5 | `rovo:agent` + one action invoked from Rovo | **PASS** | Demo site: agent listed in Rovo; golden P1/P2/P5/P7/P9/P12/P8b PASS (owner); `forge logs`: `get-official-sources: ok` ×5, `get-case-snapshot: refused` ×1 | Drop Best Agents target |
| 6 | `rovo:mcp` tool invoked | **Not tested in this phase (deferred)** | D-011: MCP target deferred in Phase 0 (allowed scope cut #1); proven later, see docs/mcp/MCP_SETUP.md | Drop MCP target |
| 7 | Confluence page write from the app | **PASS** | OWNER CHECK B: PPDOS page 491521 created (v1) then updated (v2), one page. Churn → build task 15 | Static page once |
| 8 | Marketplace vendor account available | **Not tested in this phase (deferred)** | D-011: Marketplace deferred (allowed scope cut #2). Distribution "Sharing" works for portal customers | Drop Marketplace target |

## Never-cut items (docs/08) — status after Phase 0
- **Approval-before-write / idempotency:** no write paths yet. All Rovo actions are GET, and Phase 0 makes no Jira writes. These are Phase 3 build items.
- **Portal access check:** PASS (criterion 3), server-side and fail-closed.
- **Honest labels:** SAMPLE DATA on all demo data and the dossier; OFFICIAL SOURCE label; drafts labelled "Draft — needs counsellor approval"; stale reasons computed in code.
- **Demo reliability:** the demo site is seeded idempotently. Risks: 90-day expiry (2027-03-07) and the platform AUP chat-taint behaviour (use fresh chats).

## Open risks carried into Phase 1
1. Desk resolvers lack a server-side agent check (build task 17, MEDIUM).
2. the privacy note wording (internal note, not included in this repository) vs D-009 (build task 18, MEDIUM; owner approval needed).
3. Resolver and action-wrapper tests missing (build task 19).
4. Golden P6/P10/P11 were not run live in Phase 0 (later runs: docs/eval/).
5. Demo-site expiry must fall after the judging window (owner to confirm the dates).

## Recommendation: **GO for Phase 1** (conditional)
Six of the eight kill criteria PASS with evidence, and the remaining two are allowed, recorded scope cuts (D-011). There are no FAILs and no open HIGH findings. Conditions: complete OWNER CHECK D (closes build task 13 if P3/P6/P10/P11 pass), and schedule build task 17/18/19 early in Phase 1.

**Recommended first 3 Phase 1 tasks:**
1. **Case model + AU-500 pack + task generation** feeding a ranked Today's Desk (docs/08 Dec 9–11 exit: "Desk shows real ranked cases from JSM"); then build task 16, "find priority cases", as a GET action.
2. **build task 17:** server-side agent/project check + cooldown on desk resolvers. Do this before any write path exists.
3. **build task 19 + build task 15:** tests for resolvers and the action wrapper, plus a hash-based dossier noop, so the Phase 2 engine builds on tested plumbing.
