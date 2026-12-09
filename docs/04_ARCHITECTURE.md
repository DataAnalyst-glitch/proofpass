# 04 — Architecture (v3)

> **Status note (2026-12-10, D-041).** This is the original locked text. Items marked **Roadmap** or struck as "not built" were promised here but are **not built**; the repo, `docs/ops/GAP_ANALYSIS.md` and `docs/12` are the source of truth for what exists. The module list below is a plan; the real folders are `app/src/{engine,domain,resolvers,actions,frontend,packs}`.

## Shape
One Forge app. No external server, no external database, no separate web portal. Everything runs on Atlassian Forge.

| Concern | Where |
|---|---|
| Student Case | JSM request (canonical) |
| Journey tasks | Linked Jira work items |
| Rule versions, events, approvals, receipts, metrics | Forge storage (KVS or Forge SQL — decide in Phase 0) |
| Source dossiers | Confluence pages |
| Counsellor UI | `jiraServiceManagement:queuePage` (Today's Desk + Review) |
| Student UI | JSM portal modules: request detail panel (case), portal header/subheader is **Roadmap, not built** |
| Optional agent context | `jira:issuePanel` on the case (only if time permits) |
| Source monitoring | Forge `scheduledTrigger` + async event for fetch/diff |
| AI | Rovo agent + actions; Forge LLM not required |
| Optional | `rovo:mcp` referencing the same actions |

## Modules (code folders)
`engine/` (registry, versioning, diff, impact, validator, approval, executor, receipt), `packs/` (AU JSON; UK is Roadmap), `desk/` (queue page UI), `portal/` (portal panels), `rovo/` (agent + actions), `confluence/` (dossier writer), `metrics/`.

## Integration rules
- JSM request is the single truth for a case. Forge storage holds engine records keyed by case key; it never duplicates case status.
- External fetch: only allowlisted official hosts (immi.homeaffairs.gov.au, www.studyaustralia.gov.au; www.gov.uk only if a UK pack is ever built; **not built**, not in the manifest) declared in manifest `permissions.external.fetch`.
- Portal panels must verify the viewing customer is the request reporter (or an authorised participant) before returning case data — server-side, in the resolver.
- Least-privilege scopes; each scope documented with its reason.

## Reliability
Idempotency keys for every Jira write; explicit sync state (Pending / Applied / Failed); retry with backoff for failed writes; correlation IDs in logs with no personal data.
