# 12 — Risks, assumptions and decision log

## Top risks
| Risk | Severity | Mitigation / trigger |
|---|---|---|
| Forge/Rovo capability or permission mismatch | High | Phase 0 live spike; adapt to supported modules; never fake integration |
| Scope creep across full student journey | High | Golden journey first; optional community and trends last |
| Incorrect/stale immigration or university information | Critical | Official allowlist, provenance, timestamps, human review, visible uncertainty |
| Sensitive data leakage | Critical | v3 collects none; portal resolver access tests; no PII in logs/prompts |
| AI hallucination or prompt injection | High | Deterministic validator, source allowlist, untrusted-content handling, human approval |
| Jira sync duplicates or drift | High | Outbox, idempotency, reconciliation and failure state |
| Demo relies on mock integrations | High | Label fixtures; show real Forge install/invocation separately |
| Programme catalogue incompleteness | Medium | State curated 30-university initial scope; programme-level source verification |

## Assumptions to validate
- Current Codegeist rules still require a working/installable Forge app and eligible Atlassian integration; verify official rules at build start and before submission.
- Current Forge/Rovo/MCP module names, scopes and availability must be checked against official docs; this pack does not guarantee a specific module is available to every account.
- Official-source monitoring may be constrained by robots, rate limits, dynamic pages and terms; monitor only approved sources and provide manual source refresh fallback.

## Decision log template
For each decision record: ID, date, owner, context, options, decision, rationale, affected requirements, risks, reversibility, Jira issues, approval evidence.

## Locked decisions
- (v3) Counsellor-first advisory desk; student is secondary user via JSM portal.
- (v3.1) Australia Student visa (500) primary pack; UK stretch pack (data only).
- Evidence & Intelligence Layer is part of core architecture, not a separate product.
- Official-source change notifications and consequential Jira actions require human approval.
- Readiness is completeness only, not probability.
- No passport/bank/identity data collected at all.
- (v3) Flights, accommodation, work guidance, community and document upload removed from scope.

## v3 decision record — D-003 (Dec 7, 2026)
- **Owner:** Venkat Pathuri (product owner)
- **Context:** 15 days to deadline; v2 needed 15–29 days and an external stack judges cannot test inside Atlassian.
- **Decision:** Lock v3 — counsellor-first, Forge-only, JSM portal for students, UK pack only (superseded by D-004), Today's Desk, Decision Receipt, three metrics. See docs/15.
- **Rationale:** daily counsellor use, deeper JSM/Jira/Confluence/Rovo fit, feasible in time, no sensitive data.
- **Reversibility:** engine/pack split keeps future packs possible.

## v3 added risks
| Risk | Severity | Mitigation |
|---|---|---|
| Judges' site lacks JSM/Rovo | High | Prepared demo site + test accounts, plus install link with prerequisites |
| Portal panel not visible to customers | High | Phase 0 spike; fallback = public JSM comment |
| Archived pre-change AU snapshot not available | Medium | Use official change notice page as before/after evidence; else labelled simulated change |
| rovo:mcp Preview instability | Medium | Optional; dropped on first failure |
| Time overrun | High | Feature freeze Dec 19; cut list in docs/08 |

## D-004 (Dec 7, 2026) — Australia primary pack
- **Owner:** Venkat Pathuri
- **Decision:** Primary pack = Australia Student visa (subclass 500). UK Student route = stretch second pack, data only, started only if AU core is complete by Dec 18.
- **Rationale:** a real official rule change took effect on 2 Oct 2026 (onshore applications and family members) → real, verifiable Journey Pulse demo instead of a simulated one; large Indian student market. Adding UK with zero engine code proves the engine is generic.
- **Constraint:** all rule values come from official pages with stored excerpts; never from memory or third-party blogs.

## D-005 (Dec 7, 2026) — Score levers ("proof over features")
1. **Real pilot:** one real counsellor/consultancy uses the app Dec 16–19 with 5–10 consented, non-sensitive cases. Real metrics and one quote (with permission) replace sample numbers in the video. If no pilot partner is found, metrics stay labelled `SAMPLE DATA`.
2. **Real rule change** (D-004).
3. **Design polish:** Atlassian UI Kit, native look, empty/loading/error states on every screen.
4. **Tech proof:** fresh install on a second site; test results in README; video shows a write being blocked before approval.
5. **Before/after time:** one comparison taken from the pilot only, never estimated.

## D-006 (Dec 7, 2026) — Build tooling and way of working
- Built with **Claude Code CLI** (auto mode) by the product owner. Declare "Claude Code" in Devpost "Built with". Past Codegeist rules neither allow nor forbid AI coding tools; Codegeist 2025 had a Rovo Dev (AI agent) bonus. Re-check the 2026 full rules (AI tools, India eligibility) in preflight.
- **One step at a time:** one Claude Code window, one prompt per phase, next phase only after the previous final report is reviewed.
- Every Claude Code prompt = ROLE (senior specialist) + CONTEXT + HARD RULES with stop points + FINAL REPORT, self-contained; split into 2 parts if too long.
- Claude (desktop chat) may verify work on the owner's computer through the device bridge when a project folder is connected (commands ≤45 s; no `forge login`, no browser logins).

## D-007 (Dec 7, 2026) — Product name
- **Decision:** Product renamed from PATHWAY 360 to **ProofPass — Study Abroad Counsellor Desk** (brand + audience descriptor). Rovo agent: **ProofPass Copilot**. Dev site: `proofpass-dev`.
- **Rationale:** "Proof" = evidence (core differentiator), "Pass" = boarding pass (journey to departure); descriptor tells judges instantly who it is for.
- **Check before final:** search Atlassian Marketplace and Devpost for an existing "ProofPass" app; avoid third-party trademarks.

## D-009 (Dec 8, 2026) — Privacy-by-design for Forge storage
- **Owner:** Venkat Pathuri
- **Decision:** Forge storage (engine records) must never contain names, emails, accountIds or any other personal data. Cases are referenced only by JSM request key (e.g. ADV-1). Personal data stays in JSM. The Developer Console answer "stores personal data: No" must stay true.
- **Applies to:** Forge storage, Confluence dossiers, logs.
- **Reversibility:** a reversal would need a new decision, a privacy policy update and a console update.

## D-010 (Dec 8, 2026) — Build tracking
- **Owner:** Venkat Pathuri
- **Decision:** Lightweight Jira project **P360** ("ProofPass Build", company-managed Kanban) driven by Claude Code via REST (`tools/p360.mjs`). No Rovo MCP for tracking.
- **Note:** the Kanban workflow has Backlog / Selected for Development / In Progress / Done. It has no In Review or Blocked; labels are used until the owner adds statuses.

## D-011 (Dec 8, 2026) — rovo:mcp and Marketplace deferred
- **Owner:** Venkat Pathuri
- **Decision:** `rovo:mcp` is deferred until the core golden flow is done. No Marketplace vendor account for now (Marketplace bonus not targeted).

## D-012 (Dec 8, 2026) — Owner decisions after Phase 0 Part 2A
- **Owner:** Venkat Pathuri
- **P360 statuses:** keep the Kanban workflow; use labels `in-review` / `blocked` (no workflow change).
- **ARCHIVED SNAPSHOT (S1):** https://web.archive.org/web/20260915083537/https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500, subject to a Phase 1 content check against S2 (P360-15 kept).
- **Rovo:** enabled on pvenkat; owner is site admin with Rovo Studio access.
- **First Rovo actions (Phase 0):** three GET actions — official sources, case snapshot, student-update draft. "Find priority cases" moves to Phase 1 (needs the engine).
- **Approvals:** qa-verifier + security-reviewer runs approved; `forge deploy --approve MAJOR_VERSION_RULE` approved for the **development** environment only.

## D-013 (Dec 8, 2026) — Two sites (CANDIDATE text, superseded by D-013 FINAL below)
Numbered D-013 because D-012 is already used (owner decisions after Part 2A).
- **Correction to D-012:** pvenkat.atlassian.net is a **Free** plan site. Rovo access is switched on in admin, but Rovo Chat / Browse agents is not available anywhere in the UI. Atlassian lists Rovo for Standard/Premium/Enterprise only, so OWNER CHECK C was BLOCKED there (stop point d).
- **pvenkat.atlassian.net = dev/build site:** P360 tracking, ADV + PPDOS spike data, desk/portal spikes. No destructive changes.
- **one-atlas-zugj.atlassian.net = Rovo testing + judge demo site.** This is a Forge demo site provisioned 2026-12-08 with `forge site provision`. **Expires 2027-03-07.** Docs say it is "a fully featured Atlassian cloud site with realistic seeded data and enterprise editions of Jira, Confluence, Jira Service Management, and Rovo"; it is active for 90 days; there is one per developer; and "the CLI doesn't extend or deactivate sites" (`forge site deactivate` exists in CLI 16.1.0). Source: https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/ and https://developer.atlassian.com/platform/forge/cli-reference/site-provision/ (accessed 2026-12-08). No cost or billing step was shown; the docs neither state a price nor say it is free. Not documented: inviting extra users/customers, or extension beyond 90 days.
- App installed there (development env, installation e51131a2-992d-40c4-a93a-6c8ff13a3be5, Jira + Confluence).
- **Risk:** the 2027-03-07 expiry must be after Codegeist judging. Verify the judging window, and re-provision plus re-seed if needed (all scripted, below).
- **Later migration (not done; all scriptable via REST with Node fetch):**
  1. JSM project (key ADV) + request type(s) + portal.
  2. Two SAMPLE customers (lakshmi-equivalent and Test Student Two), plus SAMPLE requests ADV-1/ADV-2 raised for them (needs the experimental customer API header).
  3. Confluence space PPDOS.
  4. Run "Check official sources" on Today's Desk (Jira KVS records) and "Write Confluence dossier".
  5. Optional: queue setup. P360 stays on pvenkat.

## D-013 FINAL (Dec 8, 2026) — Owner approved, with a change
- **one-atlas-zugj.atlassian.net (Forge demo site) is the PRIMARY site** for building, Rovo testing and judging. Expires **2027-03-07**.
- **pvenkat.atlassian.net is a fresh-install test site only.** P360 build tracking stays there (`tools/p360.mjs` default), and existing spike data is kept, not deleted.
- **Seed script approved:** `tools/seed-demo.mjs` (idempotent, SAMPLE DATA only, FORGE_EMAIL/FORGE_API_TOKEN from the environment, never printed). Seeded 2026-12-08:
  - JSM project ADV, id 10202, service desk 14, request type 320 "Get IT help" (ITSM template; the general template returned 400).
  - ADV-1 (Test Student One – SAMPLE DATA) and ADV-2 (Test Student Two – SAMPLE DATA).
  - Confluence space PPDOS, id 2883587.
- **Finding:** on this site the JSM customer-list API does not show the two API-added customers, so membership is proven by the request reporter. Portal access is confirmed live in OWNER CHECK D. JQL search also lags behind new issues, so the seed script reads issue keys directly.
