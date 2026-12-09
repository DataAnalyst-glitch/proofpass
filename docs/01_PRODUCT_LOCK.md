# 01 — Product Lock (v3)

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo, `docs/ops/GAP_ANALYSIS.md` and `docs/12` are the source of truth for what exists.

## 1. Identity
**Name:** ProofPass
**Positioning:** The Evidence-Driven Advisory Desk for Global Student Mobility.
**Codegeist category:** Apps for Specialized Industries (education / student mobility advisory).
**Primary user:** Study-abroad counsellor at a consultancy or university international office. Manages many student cases at once.
**Secondary user:** Student. Sees their own case progress, evidence status and approved next steps in the JSM customer portal.

## 2. Problem
A counsellor handles dozens of student cases. Each depends on documents, deadlines and official rules that change (e.g. Australia's Student visa subclass 500 rules, which changed on 2 October 2026). Today this lives in spreadsheets, email and memory. Counsellors cannot easily see which case needs attention first, which cases a rule change affects, or prove later why a student was told something. Students don't know what is missing or what happens next.

## 3. Core experience (the golden flow)
1. **Today's Desk** (JSM queue page): deterministic priority queue of cases needing action today: cases affected by an unreviewed rule change, checklist items to check again, soonest intake, missing case facts (all computed from the case facts and official sources; no task or due-date data is used).
2. **Journey Pulse:** monitors a small allowlist of official Australian Student visa sources; detects a change; versions the rule; maps affected cases with an explicit condition match.
3. **Human review:** counsellor sees old vs new rule, source, affected cases and why each matched; Confirm / Correct / Reject.
4. **Decision Receipt + Jira action:** only after approval, an idempotent Jira follow-up task is created and a receipt is recorded.
5. **Student portal:** student sees only the updates their counsellor approved and published, with official sources. (Roadmap, not built: case progress and a readiness rubric.)
6. **Rovo counsellor agent:** evidence-grounded answers ("which cases first today, and why?"); write actions need confirmation.
7. **Impact metrics:** Cases needing review (D-024), Rule changes reviewed, Median review time, computed from real event timestamps.

## 4. Locked scope — BUILD
| Feature | Why |
|---|---|
| JSM student portal panels | Student self-service without a Jira licence |
| Today's Desk (queue page) | Daily counsellor usage |
| Evidence Intelligence Engine (generic) | Main differentiation |
| Australia Student visa (500) pack — primary | Real, recent official rule change to demo |
| ~~UK Student route pack — stretch, data only~~ **Roadmap, not built** (D-040/D-041; see docs/ops/UK_AND_MARKETPLACE_FEASIBILITY.md) | Would prove the engine is generic |
| Human approval + Decision Receipt | Trust and accountability |
| Evidence checklist: status per item, no documents, no percentage (**the readiness-percentage rubric is Roadmap, not built**) | Clear done/missing view |
| Rovo counsellor agent + actions | Native Atlassian intelligence; Best Agents bonus |
| Confluence source dossiers | Provenance |
| Three impact metrics | Measurable value |

## 5. Conditional (only if Phase 0 proves it cheaply; never at the cost of core)
- `rovo:mcp` exposing the same actions as tools → Best App with Atlassian MCP bonus.
- Marketplace listing submission → Best Marketplace published app bonus. **Not pursued** (D-011, D-040); see docs/ops/UK_AND_MARKETPLACE_FEASIBILITY.md.
- Teamwork Graph: only if a genuinely useful, working integration exists. Default: not built.

## 6. DO NOT BUILD (this hackathon)
USA/Canada packs; more than two country packs; 30-university catalogue; programme discovery; document upload/storage; visa or admission success prediction; flights, accommodation, part-time work guidance; community (ProofPass Connect); budget estimator; HR/Tax/Export modules (pitch only); any separate web portal, external database or backend server.

## 7. Engine vs Pack
The engine (source registry, rule versioning, change detection, impact mapping, approval, audit, actions) contains no country-specific code. Each country pack is a versioned data file (JSON) of sources, rules, conditions, affected case types and review instructions. No configuration UI is built. Pitch line, stated as design intent, not a shipped feature: "ProofPass starts with Australian (and UK) student visa advisory workflows. Its configurable evidence-and-rule engine is designed to support other regulated advisory workflows in the future."

## 8. Principles
Counsellor decides; evidence before advice; source freshness; human control; least privilege; privacy by design (by not collecting); explainable status; honest limitations.
