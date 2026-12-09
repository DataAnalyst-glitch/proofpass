# 08 — Phased build plan (v3)

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo, `docs/ops/GAP_ANALYSIS.md` and `docs/12` are the source of truth for what exists. Dates below are the original plan. Phases 0–2 are done; see docs/ops/GAP_ANALYSIS.md for the current backlog.

Deadline: Dec 22, 2026, 12:00 PM Pacific = **Dec 23, 1:30 AM IST**. Internal submit target: **Dec 22, 8:00 PM IST**. Feature freeze: **Dec 19**.

| Dates | Phase | Exit |
|---|---|---|
| Dec 8 | **Phase 0 — feasibility spikes** | Kill-criteria table below filled with evidence |
| Dec 9–11 | Case model, AU pack, ~~task generation (not built)~~, Today's Desk | Desk shows real ranked cases from JSM |
| Dec 12–14 | Engine: monitor, versioning, diff, impact mapping, validator | Real Oct 2026 AU change (archived vs live) produces a PROPOSED event with matched cases |
| Dec 15–16 | Review UI, approval, invalidation, Decision Receipt, idempotent Jira action | Approve → exactly one task per case, receipt stored |
| Dec 17–18 | Student portal panel, Rovo agent + actions, Confluence dossiers, metrics | Student sees approved step; Rovo answers with citations |
| Dec 18 (stretch) | ~~UK pack as data only~~ **Not built; skipped (D-040/D-041)** | — |
| Dec 19 | Optional `rovo:mcp`; security/access tests; **feature freeze** | Critical invariants pass |
| Dec 20 | Judge install link + test site, README (Marketplace not pursued) | Fresh install works on a second site |
| Dec 21 | Video (under 5 min), Devpost text | Video public on YouTube |
| Dec 22 | Buffer, final checks, submit by 8 PM IST | Submitted |

## Phase 0 kill criteria (decide by end of Dec 8)
| Spike | If it fails |
|---|---|
| Forge app installs on JSM + Jira site | Stop; fix environment before anything else |
| `queuePage` renders, reads JSM requests | Fallback: `jira:projectPage` for Today's Desk |
| Portal request panel visible to a customer account, scoped to own request | Fallback: approved-next-step posted as a public JSM comment |
| Forge fetch of one Home Affairs page + hash | Fallback: manual "check now" with pasted archived snapshot |
| `rovo:agent` + one action invoked from Rovo | Drop Best Agents target; keep core |
| `rovo:mcp` tool invoked | Drop MCP target (no further time spent) |
| Confluence page write from the app | Fallback: dossier as a static page created once, link from app |
| Marketplace vendor account available | Drop Marketplace target |

Scope cuts, in order, if late: MCP → Marketplace → Confluence auto-update → metrics panel polish. Never cut: approval-before-write, idempotency, portal access check, honest labels, demo reliability.
