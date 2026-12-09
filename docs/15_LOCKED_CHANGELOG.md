# 15 — Locked version changelog

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo, `docs/ops/GAP_ANALYSIS.md` and `docs/12` are the source of truth for what exists. This changelog is history.

## v3.1 — (locked Dec 7, 2026, product owner: Venkat Pathuri)
- D-007: renamed to ProofPass — Study Abroad Counsellor Desk; Rovo agent "ProofPass Copilot".
- D-004: Australia Student visa (500) is the primary pack, using the real 2 Oct 2026 rule change; UK becomes a stretch pack (data only, zero engine changes).
- D-005: score levers — real pilot, real rule change, design polish, tech proof, pilot-based before/after.
- D-006: Claude Code CLI build, one-step-at-a-time workflow, prompt structure, device-bridge verification.
- Added `docs/16_AGENTS_AND_SKILLS.md`, `.claude/agents/`, `.claude/skills/`, `docs/17_PREFLIGHT.md`.

## v3 — Counsellor-first, Forge-native (locked Dec 7, 2026, product owner: Venkat Pathuri)
**Added**
- Counsellor Advisory Desk positioning; counsellor primary, student secondary.
- Today's Desk on `jiraServiceManagement:queuePage` with deterministic priority queue.
- Student view through JSM customer portal panels (no Jira licence for students).
- Engine vs Pack split; country packs as JSON data files (v3.1: Australia primary, UK stretch).
- Rule versioning, impact explainability (condition match), approval invalidation.
- Decision Receipt per decision.
- Three impact metrics (as built: Cases needing review, Rule changes reviewed, Median review time; D-024).
- One case = one canonical JSM request; tasks as linked work items.
- Phase 0 kill criteria with fallbacks; feature freeze Dec 19; submit by Dec 22 8 PM IST.
- Judge access plan (install link + prepared demo site).

**Removed**
- Next.js portal, Fastify API, PostgreSQL, worker, object storage.
- Document upload (replaced by counsellor-verified checklist status).
- USA/Canada, 30-university catalogue, programme discovery, flights, accommodation, work guidance, community, budget estimator.

**Kept from v2**
Evidence before advice; deterministic validation; human Confirm/Correct/Reject before any consequential write; idempotency; student transparency; completeness-only readiness; separation of Claude Code MCP and app `rovo:mcp`; Jira build board discipline; honest labels.

## v2 — Evidence & Intelligence integration
See git history / previous pack.

## Change control
v3 is the build contract. Any change needs a recorded decision in `docs/12_RISKS_AND_DECISIONS.md` and product-owner approval. Claude Code must not silently reinterpret the lock.
