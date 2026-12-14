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
- **Decision:** Product named **ProofPass — Study Abroad Counsellor Desk** (brand + audience descriptor). Rovo agent: **ProofPass Copilot**. Dev site: `proofpass-dev`.
- **Rationale:** "Proof" = evidence (core differentiator), "Pass" = boarding pass (journey to departure); descriptor tells judges instantly who it is for.
- **Check before final:** search Atlassian Marketplace and Devpost for an existing "ProofPass" app; avoid third-party trademarks.

## D-009 (Dec 8, 2026) — Privacy-by-design for Forge storage
- **Owner:** Venkat Pathuri
- **Decision:** Forge storage (engine records) must never contain names, emails, accountIds or any other personal data. Cases are referenced only by JSM request key (e.g. ADV-1). Personal data stays in JSM. The Developer Console answer "stores personal data: No" must stay true.
- **Applies to:** Forge storage, Confluence dossiers, logs.
- **Reversibility:** a reversal would need a new decision, a privacy policy update and a console update.

## D-010 (Dec 8, 2026) — Build tracking
- **Owner:** Venkat Pathuri
- **Decision:** Lightweight Jira project **the build tracker** ("ProofPass Build", company-managed Kanban) driven by Claude Code via REST (`tools/p360.mjs`). No Rovo MCP for tracking.
- **Note:** the Kanban workflow has Backlog / Selected for Development / In Progress / Done. It has no In Review or Blocked; labels are used until the owner adds statuses.

## D-011 (Dec 8, 2026) — rovo:mcp and Marketplace deferred
- **Owner:** Venkat Pathuri
- **Decision:** `rovo:mcp` is deferred until the core golden flow is done. No Marketplace vendor account for now (Marketplace bonus not targeted).

## D-012 (Dec 8, 2026) — Owner decisions after Phase 0 Part 2A
- **Owner:** Venkat Pathuri
- **the build tracker statuses:** keep the Kanban workflow; use labels `in-review` / `blocked` (no workflow change).
- **ARCHIVED SNAPSHOT (S1):** https://web.archive.org/web/20260915083537/https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500, subject to a Phase 1 content check against S2 (build task 15 kept).
- **Rovo:** enabled on the build site; owner is site admin with Rovo Studio access.
- **First Rovo actions (Phase 0):** three GET actions — official sources, case snapshot, student-update draft. "Find priority cases" moves to Phase 1 (needs the engine).
- **Approvals:** qa-verifier + security-reviewer runs approved; `forge deploy --approve MAJOR_VERSION_RULE` approved for the **development** environment only.

## D-013 (Dec 8, 2026) — Two sites (CANDIDATE text, superseded by D-013 FINAL below)
Numbered D-013 because D-012 is already used (owner decisions after Part 2A).
- **Correction to D-012:** the build site is a **Free** plan site. Rovo access is switched on in admin, but Rovo Chat / Browse agents is not available anywhere in the UI. Atlassian lists Rovo for Standard/Premium/Enterprise only, so OWNER CHECK C was BLOCKED there (stop point d).
- **the build site = dev/build site:** the build tracker tracking, ADV + PPDOS spike data, desk/portal spikes. No destructive changes.
- **the demo site = Rovo testing + judge demo site.** This is a Forge demo site provisioned 2026-12-08 with `forge site provision`. **Expires 2027-03-07.** Docs say it is "a fully featured Atlassian cloud site with realistic seeded data and enterprise editions of Jira, Confluence, Jira Service Management, and Rovo"; it is active for 90 days; there is one per developer; and "the CLI doesn't extend or deactivate sites" (`forge site deactivate` exists in CLI 16.1.0). Source: https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/ and https://developer.atlassian.com/platform/forge/cli-reference/site-provision/ (accessed 2026-12-08). No cost or billing step was shown; the docs neither state a price nor say it is free. Not documented: inviting extra users/customers, or extension beyond 90 days.
- App installed there (development env, installation e51131a2-992d-40c4-a93a-6c8ff13a3be5, Jira + Confluence).
- **Risk:** the 2027-03-07 expiry must be after Codegeist judging. Verify the judging window, and re-provision plus re-seed if needed (all scripted, below).
- **Later migration (not done; all scriptable via REST with Node fetch):**
  1. JSM project (key ADV) + request type(s) + portal.
  2. Two SAMPLE customers (Test Student One and Test Student Two), plus SAMPLE requests ADV-1/ADV-2 raised for them (needs the experimental customer API header).
  3. Confluence space PPDOS.
  4. Run "Check official sources" on Today's Desk (Jira KVS records) and "Write Confluence dossier".
  5. Optional: queue setup. the build tracker stays on the build site.

## D-013 FINAL (Dec 8, 2026) — Owner approved, with a change
- **The demo site (Forge demo site) is the PRIMARY site** for building, Rovo testing and judging. Expires **2027-03-07**.
- **The build site is a fresh-install test site only.** Build tracking stays there (`tools/p360.mjs` default), and existing spike data is kept, not deleted.
- **Seed script approved:** `tools/seed-demo.mjs` (idempotent, SAMPLE DATA only, FORGE_EMAIL/FORGE_API_TOKEN from the environment, never printed). Seeded 2026-12-08:
  - JSM project ADV, id 10202, service desk 14, request type 320 "Get IT help" (ITSM template; the general template returned 400).
  - ADV-1 (Test Student One – SAMPLE DATA) and ADV-2 (Test Student Two – SAMPLE DATA).
  - Confluence space PPDOS, id 2883587.
- **Finding:** on this site the JSM customer-list API does not show the two API-added customers, so membership is proven by the request reporter. Portal access is confirmed live in OWNER CHECK D. JQL search also lags behind new issues, so the seed script reads issue keys directly.

## D-014 (Dec 8, 2026) — Case facts live in a Jira issue property, never in Forge storage
- **Owner:** Venkat Pathuri (set by the Phase 1 brief; recorded by Claude Code, build task 21)
- **Decision:** Case facts are stored only as the Jira issue entity property `proofpass.case` on the JSM request: `{pack, applicationLocation, currentVisa, includesFamily, intakeMonth, coeStatus, englishTestStatus, label}`. Enums, booleans and YYYY-MM only; unknown keys and personal-data-like keys (name, email, DOB, passport, phone, money, …) are rejected by `app/src/engine/case.js`. Writes go only through the desk resolver `saveCaseFacts` (asUser, explicit counsellor action) or the SAMPLE seed script. Impact results (request key × rule) are computed on demand, returned to the caller and **never persisted or logged** (logs carry counts only). Forge KVS holds only public pack data: `rulever:*` and `change:*` records.
- **Reversibility:** high (property can be deleted; KVS has no case data).

## D-015 (Dec 8, 2026) — Minimal scope for issue-property writes: `write:issue.property:jira`
- **Context:** Atlassian spec (via Forge MCP `get-api-required-scopes`, 2026-12-08): PUT `/rest/api/3/issue/{key}/properties/{propertyKey}` requires classic `write:jira-work`, granular alternative `write:issue.property:jira` (state **Beta**). GET of the property and JQL search with `properties=` are covered by the existing `read:jira-work`.
- **Decision:** add only the granular `write:issue.property:jira` (it cannot create/edit/transition issues, unlike `write:jira-work`). Deployed as v4.0.0 (major upgrade, `--approve MAJOR_VERSION_RULE`, development only per D-012) and upgraded on both sites.
- **Risk:** Beta scope may change. Phase 3 (idempotent Jira follow-up task) will need `write:jira-work`; that is a new scope decision for the owner at that point.

## D-016 (Dec 8, 2026) — Evidence text parser p1-text-v2
- **Context:** Home Affairs pages render most content from JSON inside HTML attributes; the Phase 0 parser (p0-text-v1) keeps ~2 KB of fragments of S1 and drops the "Apply from", "Include family" and "Stay longer" text.
- **Decision:** new generic parser `app/src/engine/text.js` (`extractSearchableText`: drop scripts/styles → `<main>` → decode entities → decode JS escapes → strip tags → normalise). Used for pack evidence capture, quote checks and the live impact check. Phase 0 `checkSources` and its hashes (8f5c1e0d67fc / 7c4fe0af630f) are unchanged; v2 fingerprints are S1 9d6a8438cd9e, S2 74a8a5f131c9, archived S1 e85cccdc599a (stable across repeated fetches 2026-12-08).

## D-017 (Dec 8, 2026) — Archived versions are build-verified; no archive.org egress
- **Decision:** ARCHIVED SNAPSHOT evidence (web.archive.org, archived 2026-09-15T08:35:37Z) is fetched only by local dev tooling and machine-verified by `tools/build-pack.mjs` (fails the build if any quote is missing, any hash differs, or `archivedAt` ≠ the Wayback URL timestamp). The app does not fetch archive.org (egress unchanged: immi.homeaffairs.gov.au only); at runtime archived versions report `quote_present` with basis `archived-snapshot`, live versions are re-checked against the live page.

## D-018 (Dec 8, 2026) — AU-500 pack v1.0.0 authoring choices (needs product-owner review)
1. **R2 (further Student visa onshore):** the archived page has no separate pre-change wording for further applications, so R2's archived version reuses R1's archived "Apply from" quote ("You can be in or outside Australia when you apply…"), disclosed in `archivedNote`. The pack-author's first draft used "To continue studying in Australia, you must apply for a new Student visa", which is still on the live page and therefore not evidence of a change.
2. **R3 (visa list) and R5 (subsequent entrants) are `needs_counsellor_confirmation`:** R3 because the case model records `currentVisa: "other"` without subclass (and the live list sits under a heading "Eligible visas" while the text says listed visas cannot apply in Australia); R5 because the live page still contains other subsequent-entrant wording plus transitional wording.
3. **R5 is broad:** `includesFamily` merges "include now" and "join later", so R4 and R5 fire together. Splitting the fact is an owner decision (scope change to the case model).
4. Exemption categories are not modelled (no facts for them); counsellors are sent to the official Eligibility sections.

## Phase 1 added risk (Dec 8, 2026)
| Risk | Severity | Mitigation / trigger |
|---|---|---|
| immi.homeaffairs.gov.au returns HTTP 403 to Forge egress after repeated checks (observed 02:02Z and 02:04Z, while local fetch was 200) | High (demo reliability) | Fails closed (check_failed, no change claimed). Part 2: cooldown (build task 17), show last confirmed ChangeEvents with `lastConfirmedAt` when the live check fails (build task 20), and keep demo clicks to one run. See the Phase 1 Part 1 report §12 |

## D-019 (Dec 8, 2026) — Source-check resilience (owner decision, Phase 1 Part 2 brief; build task 20, build task 17)
- **Owner:** Venkat Pathuri. **Context:** Home Affairs returned HTTP 403 to Forge egress after repeated checks (Phase 1 Part 1 §12).
- **Decision:** per-source cooldown **6 h** from the last attempt (success or failure); one `scheduledTrigger` (`interval: day`); manual **Check now** only for agents and only outside the cooldown. On 403/challenge/timeout: one attempt, **no retry loop**, keep the **last confirmed** result and show "Last confirmed <time> · live check failed (<reason>)". Honest User-Agent `ProofPass/<version> (+<contact>)` (contact replaced by the public privacy-policy URL, D-025); never impersonate a browser, never bypass protections. The engine keeps using the last confirmed ChangeEvents.
- **Implementation:** `app/src/resolvers/live-check.js` (KVS `srcstate:<pack>:<source>` = lastAttemptAt/lastAttempt, lastConfirmedAt/lastConfirmedSha256, fingerprintChangedAt, checklist quote states; public data only). Desk loads never fetch. Migration: if no source state exists yet, "last confirmed" is derived from the Part 1 ChangeEvents (`lastConfirmedAt`) and labelled "(by the earlier impact check)". The contact address in the User-Agent was given by the owner for this purpose and is committed in code.
- **Reversibility:** high (constants).

## D-020 (Dec 8, 2026) — Split family fact (owner decision; build task 26)
- **Decision:** `includesFamily` → `includesFamilyNow` (bool|null, used by R4) and `familyJoinLater` (bool|null, used by R5). Pack AU-500 v1.1.0. Stored legacy values migrate by a declared pack map, never guessed: `false` → both false; `true`/`null` → both unknown (true cannot say which). SAMPLE facts migrated; ADV-3 is now "join later only" (R5 only), ADV-5 both. Case-level expected results unchanged (5 needing review, 2 cannot tell yet).
- **Supersedes:** D-018 item 3.

## D-021 (Dec 8, 2026) — Beta scope `write:issue.property:jira` accepted (owner decision)
- **Decision:** keep the granular Beta scope (least privilege) from D-015. build task 17 adds **no** new scope: `GET /rest/api/3/mypermissions` and JSM queue reads are covered by `read:jira-work` (checked with Forge MCP `get-api-required-scopes`, 2026-12-08).

## D-022 (Dec 8, 2026) — Phase 1 Part 2 implementation choices (Claude Code; product-owner review requested)
1. **Agent check (build task 17):** every desk resolver and the two impact Rovo actions require the caller's `SERVICEDESK_AGENT` **and** `BROWSE_PROJECTS` permission on the project (from `context.extension.project.key`; `ADV` for actions), via `mypermissions` as the user. Any error → refused. Probed live on both sites (admin: both true).
2. **Rate limits:** case writes (facts + checklist) 20/min per installation; dossier writes 3/min. One KVS counter per action name, no account ids or case keys (D-009). Best effort (no atomic increment).
3. **Checklist (build task 27):** 6 items from S1 live text (CoE, English test, financial capacity, OSHC, Genuine Student, health exams), each with a verbatim quote verified by build-pack. Statuses `not_started|collected|verified_by_counsellor` + server-time `verifiedAt` in `proofpass.case.checklist`. **Re-verify is derived, never written:** a verified item shows `re_verify` when (a) a confirmed rule change on its source took effect after the verified **date**, (b) a later successful live check saw the page fingerprint change after `verifiedAt`, or (c) its own quote was missing at the last successful check. The first successful Forge check is the fingerprint baseline (no change is claimed against the local pack snapshot).
4. **Ranking (build task 28):** count of matched unreviewed changes desc → re_verify count desc → intake soonest (not recorded last) → missing facts desc → key. "Cases at risk" = affected by a change OR has a re-verify item. Phase 1 has no review flow, so every confirmed change is "awaiting review".
5. **"Needs counsellor confirmation" chip** only when a **matched** rule carries it; an unknown result already shows "Cannot tell yet" (detail view still shows the flag).
6. **Dossier (build task 15):** a content signature (pack version, source fingerprint + status, change evidence states) is written into the page; a new version is created only when it changes.
7. **Phase 0 `checkSources`/`getSources`/`getRecentRequests`/`runImpactCheck` resolvers removed** with the PHASE 0/1 views; old `source:*` KVS records are left in place, unused.

## D-023 — Phase 1 Part 2 security review outcomes (2026-12-08, v4.8.0)
security-reviewer verdict: **PASS** (0 CRITICAL, 0 HIGH, 1 MEDIUM, 9 LOW). qa-verifier: **READY** (6/6).
- **MEDIUM fixed:** saveCaseFacts on an *invalid* stored record now keeps the valid label and every valid checklist entry (`salvageEnvelope`), so correcting facts never erases the SAMPLE label or verification history. Regression test; it fails without the fix.
- **LOW-3 fixed:** live check writes a claim (`srcclaim:<pack>:<source>`, public data only) before fetching; simultaneous runs fetch each source once.
- **LOW-8 fixed:** block-page body patterns only apply to non-200 or short (≤5,000 chars) bodies; on long 200 pages only challenge markers count.
- **Accepted / documented (owner may revisit):**
  - LOW-1 lost update between concurrent writes of `proofpass.case`: Jira entity properties have no compare-and-set. Each write merges the stored value just before it is written, so the window is milliseconds. Revisit in Phase 2.
  - LOW-2 rate limits are shared per install. This is by design: there are no account ids in KVS (D-009).
  - LOW-4 the body is read before the size cap. Only the allowlisted host is fetched, and the 15 s timeout bounds it.
  - LOW-5 the metric label "Cases at risk" is **kept as the brief specified**. It means "at risk of being affected by a rule change", not a visa outcome. **Owner decision requested:** rename it to "Cases needing review"?
  - LOW-6 the 50-case cap (oldest first). This is fine for the 10 SAMPLE cases. Pagination is a Phase 2 follow-up.
  - LOW-7 the contact email in the User-Agent is the project contact that D-019 requires. Use a role alias before a public release.
  - LOW-9 the Rovo impact actions have no rate limit. They are read-only and agent-gated.
  - Info: get-case-snapshot and draft-student-update are gated by issue visibility, not by agent status. This is the Phase 0 design; unlicensed portal customers cannot use Rovo.

## D-024 — Metric renamed: "Cases needing review" (owner, 2026-12-08)
"Cases at risk" is renamed **"Cases needing review"** in the UI, agent prompt and docs (`casesAtRisk` → `casesNeedingReview`). Desk header metrics are now: **Cases needing review · Rule changes reviewed (X of N) · Median review time**. Items to re-verify stay visible as chips.

## D-025 — User-Agent contact is a public URL, not a personal email (owner, 2026-12-08)
UA = `ProofPass/<version> (+https://gist.github.com/DataAnalyst-glitch/92d4c64bfb10e1a5a3ff665c35761568)`. The personal email was removed from code and all tracked files (live-check.js, its test, docs/12 D-019, docs/legal/PRIVACY.md). **Git history still contains it** (no history rewrite: destructive, not requested).

## D-026 — Remaining LOW findings of D-023 accepted (owner, 2026-12-08)
LOW-1, 2, 4, 6, 7 (now resolved by D-025), 9 and the informational note are accepted as documented in D-023. LOW-5 is resolved by D-024.

## D-027 — New scope `write:jira-work` (owner approved, 2026-12-08, Phase 2 Part 1)
- **Why:** an explicit Confirm creates ONE follow-up work item in project PPW (POST /rest/api/3/issue), links it to the request (POST /rest/api/3/issueLink), and every decision adds ONE INTERNAL comment (POST /rest/api/3/issue/{key}/comment with `sd.public.comment {internal:true}`). Forge MCP `get-api-required-scopes` (2026-12-08) lists `write:jira-work` as the required classic scope for all three; the JSM comment API would need `write:servicedesk-request` instead, which was **not** added.
- **Not added:** manage:jira-*, write:servicedesk-request or any other scope. `write:issue.property:jira` (D-021) is now technically covered by `write:jira-work` and could be dropped later (would be another scope change; not done now).
- **Effect:** major version 5.0.0; `forge install --upgrade --confirm-scopes` on the demo site and the build site. The PPW project exists on the **demo site only** (owner instruction).

## D-028 — Phase 2 Part 1 implementation choices (2026-12-08)
1. **"No Jira write before Confirm"** is read as: no Jira *work item*, link or student-visible change before an explicit Confirm. Correct and Reject still store their Decision Receipt (issue property) and ONE internal comment, because the brief requires a receipt for every decision. A `fact_wrong` correction also updates `proofpass.case`. **Owner to confirm.**
2. **Reasons:** Correct = fact_wrong | rule_not_applicable | needs_more_info (as briefed). Reject = rule_not_applicable | already_handled | other (other requires a note). Notes: ≤280 characters, with emails, phone numbers, runs of 8+ digits and passport-like ids refused.
3. **Review state (derived, never stored):** open → confirmed | dismissed (Reject, or Correct rule_not_applicable, or fact_wrong after which the rule no longer matches) | awaiting_info (needs_more_info) | reopened (fact_wrong but still matches) | superseded. Only matched impacts can be decided; "cannot tell yet" impacts are completed via the case facts.
4. **Invalidation:** a receipt is superseded when, after decidedAt, the source page fingerprint changes, the live wording goes missing, a newer rule version replaces the decided one, or the case facts **used by that rule** change. A superseded decision counts as "unreviewed" again, so the case moves back up the desk.
5. **Idempotency (Confirm):** key `requestKey|ruleId|ruleVersion`, stored in `proofpass.receipts.tasks` on the request (authoritative). There is also a KVS record `ppwtask:<sha256[0:16]>` (hash plus PPW key, no request key) and a label `ppkey-<sha256[0:12]>` on the task for crash recovery. Concurrency (after the security review, v5.1.0): one decision per **request** at a time through an atomic Forge KVS lock (`keyPolicy: FAIL_IF_EXISTS`, 120 s, taken over only when stale). All reads happen inside the lock, and the receipts property is compared-and-set before the write. A pending `ppwtask:` marker, also written atomically, is set before any create. A failed label search refuses instead of assuming no task. A stored task key is reused only if the issue still exists in PPW. The earlier 60 s read-back claim (v5.0.0) was NOT atomic (security H1/M1, QA 2a). A repeat Confirm returns "already confirmed" and creates nothing.
6. **Jira labels cannot contain spaces:** PPW tasks carry `proofpass` + `SAMPLE_DATA` (not "SAMPLE DATA"); the description starts with "SAMPLE DATA.". The summary is "Review <rule title without its leading 'Review'> for <key>".
7. **Median review time** = decidedAt − ChangeEvent.detectedAt (or − the superseded decision's time for a re-review), from the anonymous KVS aggregate `agg:review:<pack>` (counts + last 500 durations). The aggregate is not reset by `--reset-review` (seed tooling cannot reach Forge storage); test decisions stay in the median.
8. **Receipts:** at most 20 per request (oldest dropped); ~1 KB each, under the 32 KB entity-property limit.

## D-029 — Security review fixes for decisions (2026-12-08, v5.1.0)
The security review of v5.0.0 returned **FAIL**: 1 HIGH (H1) and 4 MEDIUM (M1–M4). QA independently reproduced M1 (2 PPW tasks in 9 of 200 jittered trials). Fixes:
- **H1 / M1:** an atomic per-request lock, using Forge KVS `keyPolicy: 'FAIL_IF_EXISTS'` (https://developer.atlassian.com/platform/forge/storage-reference/kvs-api/, accessed 2026-12-08). Every read happens inside the lock, and the receipts property is compared-and-set (full value) before the write; the corrected facts are rolled back on failure. The `ppwtask:` pending marker is created atomically before `createIssue`, and a failed label search refuses. Tests: a race with a full decision run inside the read, an outside write leading to a conflict, 5 parallel Confirms, and 50 trials × 3 parallel Confirms with 0–5 ms latency → always 1 task, 1 receipt, 1 comment.
- **M2:** receipts are **HMAC-SHA256 signed** with a per-installation key in the Forge **secret store** (`kvs.setSecret`, created on the first decision). On read, every field is validated against the pack: the rule title and versions, the evidence URL, label and version must equal the pack's, the reason must be on the allowed list, the note is re-screened, and the task map keys must match. Anything unsigned, edited or malformed is refused as a whole: it is not shown, not trusted, not overwritten, and the decision is refused with `receipts_invalid`. The agent prompt marks `counsellorNote` as untrusted text.
- **M3:** a stored follow-up task key is reused only if the issue still exists in PPW (`GET issue`, as the user). Shown live: after `--reset-review` deleted PPW-1, the next Confirm created PPW-2.
- **M4:** the record is capped at 28 KB, and the latest receipt for every rule is always kept. Task entries are kept only for retained rule versions, and the size is checked **before** any task is created.
- **L4:** note screening also refuses spaced digit groups and dates. **L5:** `--reset-review --apply` runs on the demo site only. A comment is deleted only if its receipt belongs to that case's SAMPLE receipts and its text is that receipt; a task only if its `ppkey-` label equals the hash of its own idempotency key; `deleteSubtasks=false`.
- **Accepted (LOW):** L1 (a failed internal comment is not retried on a repeat click; the UI shows a warning), L3 (the aggregate read-then-write can lose a count under concurrency; metrics only), L7 (the redundant `write:issue.property:jira` scope; drop it at the next scope change).
- Receipts written by v5.0.0 are unsigned and would now be refused. None remain: the demo was reset before 5.1.0, and the build site never had any.
- **Security re-review of v5.1.0: PASS** (H1, M1, M3, M4, L4, L5 fixed; M2 partial). New LOW items, handled in **v5.2.0**:
  - N1: a reused task key must be a PPW issue whose `proofpass.task.idempotencyKey` equals this key, so a `tasks` map pointed at another issue is ignored.
  - N3: a stale lock can be taken over by exactly one caller (an atomic `<lock>:takeover:<token>` marker), and a lock is released only by its holder.
  - L-gap: a 5xx or unknown `createIssue` failure keeps the pending task marker, so the retry backs off.
  - Live 5.2.0 smoke test: the stale `ppwtask` marker pointing at deleted PPW-2 was rejected, PPW-3 was created, and the double-click was refused once.
- **Accepted residual (LOW, N2):** a user with Edit Issues can delete or roll back whole signed receipts (the record itself is not signed). A deleted receipt reopens the impact for a new decision; it can never make an impact look reviewed. The internal comment remains as the audit trail. A signed record digest is a Phase 2 Part 2 candidate.

## D-028.1 confirmed (owner, 2026-12-08)
"No write before Confirm" = no task, no link, nothing student-visible before an explicit Confirm. Receipts and INTERNAL comments for every decision are correct.

## D-030 — Jira label `SAMPLE_DATA` accepted (owner, 2026-12-08)

## D-031 — Admin-only "Reset demo metrics" (owner, 2026-12-08; built in Phase 2 Part 2)
- Review aggregates are now split by data kind:
  - `agg:review:<pack>:sample`: decisions on SAMPLE DATA cases.
  - `agg:review:<pack>:live`: decisions on real cases.
  - The pre-split key `agg:review:<pack>` only ever held demo decisions and is treated as SAMPLE.
  - The desk shows all of them merged.
- The **"Reset demo metrics (Jira admin)"** desk action (shown only when SAMPLE cases exist) works like this:
  - It requires the agent check, a server-checked **site admin** (`mypermissions?permissions=ADMINISTER`), a typed confirmation `RESET DEMO METRICS` in a dialog, and the rate limit.
  - It deletes only the SAMPLE and legacy keys. Live metrics are never touched.
- **CLI path:** not possible without a web trigger, because Forge storage is only reachable from app code. As instructed, a 1-click desk action is used instead. `seed-demo.mjs --reset-review` prints a reminder to use it.

## D-032 — Student-visible updates (Phase 2 Part 2, 2026-12-08)
1. **Drafts** are deterministic. They come from pack templates (`studentUpdate`, validated) and use only the case's current **confirmed** receipts (by topic), its checklist statuses and the official sources. Wording is review-only and the disclaimer is exact: "This is an update from your counsellor, not a visa decision."
2. **Approve & publish** is agent-only and rate-limited, and requires `confirm: true` from an explicit in-page confirmation step. The server **rebuilds the English text itself**; client text is ignored. Updates are HMAC-signed into `proofpass.studentUpdates` (max 10 / 28 KB), with an idempotent re-publish and compare-and-set. No new scope: `write:jira-work` and `read:jira-work`.
3. **Telugu** is optional. It goes through `rovo.open`, and the counsellor pastes the reviewed text. It is published only with "I reviewed this translation" ticked, after personal-data screening, and is labelled "AI-assisted translation — reviewed by counsellor". It is never auto-published.
4. **Portal:** the reporter/participant check happens first (unchanged), then the property is read asApp. Only updates whose signature verifies are shown, newest first, with citations and the disclaimer. The PHASE 0 spike text is removed.
5. **Not in scope (roadmap):** customer notification e-mail when an update is published, and unpublishing from the desk. Unpublishing needs a Jira admin to delete the property.
6. **Confirmation dialog:** this is an in-page confirmation step (a warning section with "Yes, publish now" / "Cancel") inside the case window. UI Kit modals are not nested, to avoid stacked-modal focus problems. The server also requires the confirm flag.

### D-032 addendum — security review outcomes (2026-12-08)
- **Accepted for release: the H1 and M1 fixes.**
  - Student text may only contain the exact official citation URLs. The portal links only those.
  - The whole text is screened for personal data. The only date allowed is "(checked YYYY-MM-DD)".
- **Accepted risks (LOW):**
  1. Anyone with Edit issue on a request can delete `proofpass.studentUpdates`, or add a junk entry. A junk entry hides nothing valid; publishing then refuses with `updates_invalid` until a Jira admin cleans it up. ProofPass never overwrites history it cannot verify.
  2. The "reviewed" flag for a Telugu translation is the counsellor's statement. The server cannot judge Telugu wording. It enforces the request key and every official link, plus the personal-data screen, and labels the text "AI-assisted translation — reviewed by counsellor".
  3. The personal-data patterns miss phone numbers written in non-ASCII digits and the spaced AU mobile format `04 1234 5678`. This gap is shared with notes. Post-pilot backlog: normalise Unicode digits and add an AU mobile pattern.
  4. "Reset demo metrics" also removes the pre-split legacy aggregate key. On this demo site that key holds demo decisions only.
  5. Updates signed before the type tag (L4) no longer verify. None existed outside this session: the live test update was published on 5.5.0 and removed by `--reset-review`.
- **"Site admin" wording:** the server check is the global Jira `ADMINISTER` permission, so the UI says "Jira admin". D-031 used "site admin" informally; the intent (admin-only) is met.

## D-033 — Single bonus prize: Best Agents; Best MCP skipped (owner, 2026-12-08)
- **Decision:** enter **Best Agents** as the one bonus prize. Do not build `rovo:mcp` and do not enter "Best app with Atlassian MCP". This closes D-011 and the optional MCP item in Phase 5 (build task 7).
- **Reasons:**
  1. **Only one bonus prize per submission.** Rules: "The same Submission can win up to one Grand Prize and one Bonus Prize." MCP would compete with Best Agents, not add to it. ProofPass already qualifies for Best Agents: a `rovo:agent` with 6 reusable actions, live-verified.
  2. **`rovo:mcp` is Preview.** Outside access is off by default and must be switched on per site by an admin, which is an extra setup step for judges. From 2027-01-05, deploys also need `app.rovo` metadata.
  3. **Effort.** The proposed `get_rule_status(country, rule)` tool (option B: new action, handler and tests) is about 5–6 h, over the 4 h limit. Option A (expose `get-official-sources` as-is, about 2–3 h) adds no new capability.
  4. **Cut order** in docs/08: MCP is cut first.
- **Rule quotes** (https://codegeist2026.devpost.com/rules, read 2026-12-08):
  - Best app with Atlassian MCP ($1,500 USD, 6 awards): "All Eligible Submissions that's a Forge app that exposes tools via the Atlassian MCP server using the rovo:mcp module. These can also be combined with open-source skill.md files which users can add to their third party agents."
  - Best Agents - Rovo/Assignable agents ($1,500 USD, 6 awards): "All Eligible Submissions that's a Forge app that uses the rovo:agent module, the rovo:agentConnector module, or apps with reusable rovo:skill rovo:action that other agents can invoke as tools."
  - Multiple prizes: "The same Submission can win up to one Grand Prize and one Bonus Prize."
  - Submission form: "Select the Category and Bonus Prizes the Project is submitted into. Provide any applicable write-up associated with the Bonus Prize selected."
  - Submission Period ends Tuesday, December 22, 2026 (12:00 pm Pacific Time).
- **Source discrepancy:** https://codegeist.devpost.com/rules serves the **Codegeist 2024** rules (no MCP prize). The 2026 rules are at **https://codegeist2026.devpost.com/rules**. Always use the 2026 URL.
- **Forge docs checked (2026-12-08):** https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/ and https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-mcp/. `rovo:mcp` exposes existing actions as tools, hosted at `https://mcp.atlassian.com/forge/<appId>` with OAuth 2.1. Rovo Studio custom agents can use the tools.
- **Not changed:** code, manifest, scopes, deploy.

## D-034 — Positioning: Atlassian is the platform, ProofPass is the study-abroad domain layer (owner, 2026-12-09)
- **Decision:** position ProofPass as the study-abroad domain layer inside Jira Service Management. Atlassian provides the platform (cases, queues, portal, Rovo, Confluence); ProofPass adds the visa rules, the affected-case check and the approval flow.
- **Tagline (exact):** "ProofPass: every student's case, every rule change, one desk."
- **Subline:** "Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved."
- **Name kept: ProofPass.** Reason: a rename would force redoing the Marketplace listing, the docs and the video.
- **No team graph view.** Not built. Cross-product graph integrations stay out of scope (see docs/01).
- **Multi-consultancy story:** each consultancy installs ProofPass on its own Atlassian site. Data is isolated per site by Forge. D-009 is unchanged: no personal data outside Jira.
- **Wording rule:** positioning text describes ProofPass as a Forge app that matches official rule changes to cases, and does not describe it as a profile store or a relationship-management product.
- **Where applied:** Today's Desk header (UI text only, app 5.7.0 on development, no manifest change), README first line, docs/submission/JUDGE_GUIDE.md, the video shot list (internal note, not included in this repository; first slide).
- **Not changed:** scopes, modules, app name, manifest. The manifest has no app-level description field; the only description is the Rovo agent's, which was left as is (see report).

## D-035 — Add MCP Option A as an extra; Best Agents stays primary (owner, 2026-12-09)
- **Decision:** add one `rovo:mcp` module (`proofpass-mcp`, name "ProofPass Official Sources", 26 chars) exposing only the existing read-only action `get-official-sources`. No new action, no new scope, no UI change. App 5.8.0 on development, no install upgrade needed. **Best Agents stays the primary bonus entry.**
- **Supersedes the reasoning of D-033 (reason 1).** D-033 said only one bonus prize per submission. The 2026 rules (https://codegeist2026.devpost.com/rules, read 2026-12-09 in a browser) say: "Select the Category and Bonus Prizes the Project is submitted into." (plural) and "The same Submission can win up to one Grand Prize and one Bonus Prize." So a submission may be entered in more than one bonus prize but can win at most one. D-033 reasons 2-4 are unchanged but Option A removes the effort objection (small: one module). The Devpost submission form itself was not visible (login-gated), so whether it allows ticking several bonus prizes was not checked.
- **app.rovo metadata:** required for `rovo:mcp` from 2027-01-05 (Forge manifest reference). Added now: tag `ppass` (max 8 chars), description (max 100), keywords. No consent-screen change.
- **Exposure:** read-only, public official-source status only. Case tools stay Rovo-agent-only (D-009).
- **Admin note:** enabling "Expose tools to MCP-compatible apps" on the demo site was done 2026-12-09. Atlassian's page warns it permits "any action the app is capable of" (the `tools` list limits what is exposed).
- **Runs on Atlassian:** the 2026 rules do not mention it (no prize, bonus or requirement). Forge docs: eligibility needs no external egress except analytics; the badge is automatic and only labels the Marketplace listing. Not changed.
- **Kill criteria (any one stops MCP and reverts the manifest):** deploy rejected; new scope needed; more than 3 h total; existing tests break; external client cannot connect and call the tool after the admin switch. None triggered; the live client proof passed (development 2026-12-09, production 2026-12-10; see docs/mcp/MCP_SETUP.md).

## D-036 — UX polish of Today's Desk, UI Kit only (Part 1, 2026-12-09)
- **Decision:** improve clarity and navigation of the Desk with UI Kit components and Atlassian colour tokens only. One primary action (Review on the "Start here" card), metric cards coloured by meaning with text status, explanations moved into Tooltips, top 3 rows highlighted, plain wording, calm labelled failed live check, footer save status, "Back to Today's Desk", Jira links in a new tab.
- **Not changed:** scopes, modules, manifest, resolvers, data, domain logic, tests, tagline, SAMPLE DATA labels, disclaimers. Server-built chip text is only re-worded on screen ("re-verify" to "check again", "superseded" to "replaced").
- **Failed live check:** never hidden. Shown as a neutral "Live check blocked" lozenge plus "Live check blocked by the site (HTTP 403); showing the last confirmed result from <date>", and a summary line near the top of the page.
- **Evidence:** docs/ux/UX_AUDIT.md, before/after screenshots in docs/ux/. App 5.9.0 on development.

## D-037 — Calm visual pass and Part 2 UX (UI Kit only, 2026-12-09)
- **Decision:** one strong colour per section; neutral cards, table and chips except unreviewed rule changes, replaced decisions and "Needs counsellor confirmation"; case window gets a "Why this case is flagged" box, collapsed official wording, and results in the fixed header; student update is three steps with a truthful confirmation (no unpublish exists, so none is promised); portal panel shows the disclaimer first and one link per row.
- **Unchanged:** scopes, modules, manifest, engine, receipts, locks, data model, access checks, quotes (verbatim), tagline, SAMPLE DATA labels, disclaimer.
- **Lesson:** a style constant deleted during the calm pass crashed the case window; caught by the keyboard walk, not by tests or lint. Add a UI smoke check (open a case, expand wording) to every UI deploy.
- **Evidence:** docs/ux/UX_AUDIT.md (Part 2), docs/ux/part2/ screenshots, docs/phase2/UX_PART2_REPORT.md.

## D-038 — AU500-S1 live-check block: analysis and wording (2026-12-09)
- **Finding:** S1 is readable by an honest client from this PC (identical content hash to the build-time capture) but refused (403) from Forge egress on this site; S2 is not. No other official URL carries the same S1 text (studyaustralia.gov.au page 0 of 6 pack quotes; the Genuine Student sub-page 0 of 6). Full analysis: docs/ops/S1_BLOCK_ANALYSIS.md.
- **Done (wording only, Desk UI):** the source row now states the date of the latest live check and, when the last confirmed result is older than 7 days, "needs a new live check". A blocked source is never called confirmed today.
- **Proposed, not done:** agent label and stale text, student draft "last confirmed", judge-guide paragraph (B plus C, about 3 h). Build-time capture may be quoted as a separate labelled fact; it is not a live check.
- **Decision requested from the owner:** approve B plus C; and whether to press "Check sources now" once before 2026-12-15.

## D-039 — Honest source labels and card tints (2026-12-09)
- Agent/MCP `get-official-sources`: removed top-level `httpStatus`/`fetchedAt`; added `lastConfirmed {at, basis: live check | earlier impact check, hasContentHash, hashShort}`, `latestLiveCheck {status ok|blocked|failed|not_run, httpStatus, at, reason}`, `needsNewLiveCheck`; label is "OFFICIAL SOURCE – last confirmed result (latest live check blocked)" when the latest check failed. `liveCheckFailed` kept.
- Stale text: "was last confirmed more than 7 days ago and needs a new live check". Student drafts: "(last confirmed <date>)"; the student-text screen accepts both forms so already-published SAMPLE updates still verify. No pack, quote, hash, scope or module change.
- Desk cards use accent subtlest tints (orange/blue/purple); Start here and the case "Why flagged" box use blue subtlest. Contrast (computed from token values): text 12.6 to 13.2:1, danger text 5.7 to 6.0:1.
- Not run: Rovo chat golden prompts P1/P3 (owner step).

## D-040 — Gap analysis and final backlog (2026-12-10, docs only; owner approval requested)
- **Output:** an internal gap analysis (status table, evidence per criterion, submission checklist, judge-install risks, UK check, 8-item backlog, KILL list); it is not part of this repository.
- **Findings:** (1) the app exists only in the development environment; a judge install link needs a production deploy and Distribution = Sharing (https://developer.atlassian.com/platform/forge/distribute-your-apps/, read 2026-12-10); dev/staging deployments get a TTL from 2027-02-01. (2) Install needs projects ADV and PPW (hard-coded). (3) No git remote; the local history contains the personal email (D-025). (4) The Rovo chat wording is unverified after D-039. (5) UK: no confirmed Student-route rule change; the only dated gov.uk item is the Graduate visa duration (https://www.gov.uk/student-visa, 200, 2026-12-10); a second pack is not data-only today (single-pack wiring outside engine/).
- **Discrepancy:** https://codegeist2026.devpost.com/rules returned HTTP 403 to the fetch tool on 2026-12-10 (one attempt, no workaround). The rules were read in a browser the same day; see the entry below. https://www.gov.uk/government/collections/statement-of-changes-to-the-immigration-rules returned 404.
- **Proposed (not applied):** BUILD items 1–7 (23 h), pilot optional; SKIP live UK pack and Marketplace. No code, manifest, scope or deploy change was made.

## D-041 — Release Part 1: rules verified, honesty clean-up, first-run guard, plans (2026-12-10, owner brief; no production action)
- **Owner decisions recorded (from the Part 1 brief):** skip the live UK pack and Marketplace; production deploy and Sharing approved in two parts (Part 1 = read, clean up, plan); drop the Beta scope `write:issue.property:jira` only in Part 2; fresh-history public repo only after the rules are verified; pilot go/no-go on Dec 15.
- **Rules verified** in Chrome (https://codegeist2026.devpost.com/rules, read 2026-12-10): (internal note, not included in this repository). Key quotes: install link required ("The Project must be capable of being successfully installed in a judge's test environment via an installation link"); video under 5 minutes, public on YouTube; English; no repo requirement and no test-account requirement found; no AI-tool rule found; Judging Period 2027-01-05 to 2027-02-03. The submission **form was not read**: the only entry is "Create project", which saves a project (rule: save nothing). Whether several bonus prizes can be ticked was not checked. **This supersedes D-040's "rules page 403" discrepancy.**
- **Consequence for the repo decision:** since no rule requires a repo, the fresh-history public repo is optional. Decision for Part 2.
- **Honesty clean-up (docs only):** items promised but not built are marked "Roadmap, not built" or struck through in docs 01, 02, 03, 04, 07, 08, 10, 13, 15, README, JUDGE_GUIDE, the video shot list (internal note, not included in this repository): readiness percentage rubric, journey task generation from a pack template, TASK_OVERDUE / REQUIRED_EVIDENCE_MISSING / VISA_PREP_GAP warnings and Overdue count, portal header/subheader, Rovo write actions and the original Rovo action list (replaced by the six real ones), intake request type, automatic dossier update, UK pack, Marketplace, old metric names, checklist status names (docs/05).
- **First-run guard (build task 54, app 5.18.0 on development):** `domain/setup.js`, `getDesk` returns `{setup}` when the Desk is opened outside project ADV (blocking: one UI Kit message with the steps) and a non-blocking warning when PPW is missing; the five case Rovo actions answer "The demo project ADV is not found on this site…" (`refused`, `setup: true`) instead of an error; `get-official-sources` is unchanged. A failed project lookup never blocks. Confirm without PPW was already refused with a clear message (review-core). No new scope (GET /rest/api/3/project/{key} is covered by `read:jira-work`, same as other reads: not re-checked with the Forge MCP in this part). Keys stay fixed. 9 new tests; live check: Desk opened from project CLSD on the demo site shows the message. The missing-ADV and missing-PPW variants are unit-tested only.
- **Plans (not executed):** a production plan and a feasibility note (internal note, not included in this repository). UK recommendation SKIP (17-20 h; the Graduate duration rule is expressible with zero engine changes, but there is no archived wording to detect a change, and a new egress host is a major upgrade); Marketplace SKIP (a submitted app cannot be shared by install link).
- **New risk R1:** all five rules use source S1; an installation whose S1 live check is blocked confirms no rule change and flags no cases. Decision proposed for Part 2: seed ChangeEvents from the build-time verified capture, labelled as such, or accept.
- **New risk R3:** receipts and student updates are signed per installation; switching to a production install requires `--reset-review --apply` first.

## D-042 — R1 fallback: labelled build-time capture; Beta scope removed (2026-12-10, owner brief Part 2A)
- **R1 analysis (3a/3b):** live S2 has no verbatim text for any of the five S1 rules (docs/ops/R1_BUILD_TIME_FALLBACK.md). Re-basing evidence on S2 was NOT done (pack bump and weaker wording; owner: quotes, hashes and pack evidence stay).
- **Decision implemented (3c, approved fix):** for a source never confirmed live and whose latest live check failed or was blocked, `loadEngineState` derives the rule changes in memory from the pack evidence, basis "build-time capture", no confirmation time, nothing stored. Label everywhere: "Verified from the official page at build time on <date>; the live check is blocked by the site". Engine change: one regex in `screenStudentText` (backwards compatible). No pack change, no pack version bump, no new scope. Security review fix: Confluence dossier and Desk summary strings no longer say "live" for these changes.
- **Scope:** `write:issue.property:jira` (D-015/D-021) REMOVED from the manifest; `write:jira-work` covers issue-property writes (live proof on SAMPLE ADV-2 on the development install: Confirm saved receipt rcpt-57fae883f4ae6753 + task PPW-5, student update published; then restored with `--reset-review --apply`, 0/0/0/0). Forge treats removal as a major version: development is 6.x; the demo-site install was upgraded with `--confirm-scopes`. The the build site install stays on major 5 (untouched). The scope list is now 7 scopes.
- **Known gap found by the second-pack proof (D-043):** see below.

## D-043 — Second-pack proof (test only) and judge fresh-install analysis (2026-12-10)
- A fake "Testland" pack in `second-pack.test.js` passes `validatePack` and runs through the unchanged engine, live check, Desk model and student draft (live and build-time paths). **Gap:** the Rovo/MCP source list (`domain/sources.js`, `PACK='AU-500'`) is still AU-only (2-3 h to derive from the pack). Recorded in docs/ops/ADD_A_COUNTRY.md. UK stays roadmap.
- Judge fresh-install analysis (internal, not included in this repository). Recommendation: instructions (0.5-1 h) + demo-site invitations (1-2 h); SKIP the "Create sample cases" button (8-10 h, request-type creation not tested).
- Devpost: one bonus prize only (single-choice dropdown).

## D-044 — Part 2B: production deploy and install on the demo site (2026-12-10, owner approvals)
- **Done:** production deployed (2.0.0, then 2.1.0) and installed on the demo site for Jira and Confluence; MCP tools enabled for the production install; development install on the demo site and the build site untouched; Distribution was already Sharing.
- **Found and fixed:** the Rovo agent said "Last confirmed on <capture date>" for a build-time capture (prompt rule 9 assumed a live confirmation). Added an explicit prompt rule (agent/copilot-prompt.txt) and verified on production: "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. ... This is not a live check."
- **New fact:** the changes page (S2) also returned HTTP 403 to the production install on 2026-12-09, so a fresh install has NO live-confirmed source today. The judge guide says so.
- **Two-installs behaviour recorded** in a production plan (internal note, not included in this repository). Owner items at that time: copy the install link into the submission notes; Terms of Service is "Not provided" in the console (owner decides). The production MCP proof passed on 2026-12-10 and the development install was then removed from the demo site.

## D-045 — statusSentence: code writes the freshness wording, the agent repeats it (2026-12-10, build task 57, owner brief Part 2C)
- **Why:** the build-time wording depended on a best-effort prompt rule. **Now:** `get-official-sources` (Rovo action and MCP tool, same function) returns a ready-made `statusSentence` per source, built by `domain/status-sentence.js` for: live confirmed, build-time capture with the live check blocked, blocked and never captured (no capture), check failed (not blocked), plus blocked-after-earlier-confirmation, older than 7 days, and never checked. Only "live"/"succeeded" appears when the latest live check succeeded; a build-time capture is never "last confirmed".
- Prompt rule 9 now says: repeat `statusSentence` VERBATIM; never compose freshness wording; never state a date, time or HTTP code that is not in it. Unit tests: `status-sentence.test.js` (all states) and a prompt test.
- **Proof on production 2.2.0+ (2026-12-10):** P1 and P3, three fresh Rovo chats each, 6/6 PASS, sentences repeated word for word (`docs/eval/GOLDEN_P1_P3_RELEASE_2C.md`). One wording found during the proof and fixed before the counted runs: S2 "not captured" was misleading (S2 has no pack rules, so no build-time capture is used); now "ProofPass has no confirmed result or build-time capture for this source".
- MCP: same field in the same output; production MCP call passed on 2026-12-10 (docs/phase2/RELEASE_PART2B_REPORT.md, row 8).

## D-046 — "Load sample cases" first-run button (2026-12-10, build task 57, owner decision (b))
- **What:** on an ADV Desk with no cases a card offers **Load sample cases**: 3 fictional SAMPLE DATA requests (Task type, labels `proofpass-sample`, `proofpass-sample-N`, `SAMPLE_DATA`, issue property `proofpass.case` with label SAMPLE DATA) with facts chosen so that all five rule changes match at least one case. **Remove sample cases** (Demo tools) deletes exactly those. Existing scopes only (`read:jira-work`, `write:jira-work`); manifest unchanged (tested).
- **Safety:** agents only (SERVICEDESK_AGENT), rate limited, KVS lock; at most 3; idempotent; removal requires label AND summary prefix AND property label. `getDesk` returns only a count.
- **Found by the live test on a throwaway JSM project (PPZT, created and deleted on the demo site; ADV and PPW untouched):** Jira's search index lagged (0 results after 6 s), so a search-only idempotency check created 3 more on the second click. Fixed: the install remembers the created issue keys (KVS, keys only) and reads them back directly; `getDesk` also merges them by direct read. Re-run: second click created nothing; direct reads showed Task, SAMPLE DATA summary, labels and property; removal deleted 3; project deleted (HTTP 204).
- **Limits (honest):** the issues are not raised through the customer portal (no request type), so the student portal panel has nothing for them; the Rovo actions search with the same index and may lag a short while after loading. The pack has **five** rule changes (R1 to R5), not six.
- **Not tested in the real app UI:** the Desk only opens in a project with the key ADV, which exists on the demo site, so the button itself was not clicked in a clean ADV (a clean ADV can only be tested on a second site). Core logic ran live against Jira; the UI path is covered by unit tests and a read-only smoke check. Owner/second-site test recommended (Part 2C report).

## D-047 — Development install removed from the demo site; blocked-source Desk wording (2026-12-10, build task 57)
- Dev S2 evidence saved first (`docs/submission/evidence/DEV_S2_LIVE_EVIDENCE.md`, screenshot gitignored). Then `forge uninstall` of the development installation e51131a2… on the demo site only (Jira + Confluence). `forge install list`: production on the demo site (v2, up to date) and development on the build site (v5, unchanged).
- Desk, blocked source: one calm sentence ("The official site blocks automated checks from this cloud...") and an **Open official page** link in every blocked row; grammar "was blocked". No retries, no bypass, "Check sources now" not pressed on production.
- **Terms of Service (task 6):** not required for Sharing with an installation link (docs list none; console shows ToS "Not provided" while Distribution is "Sharing with anyone" and the link exists). Nothing written or invented. See the rules audit (internal note, not included in this repository), section D.

## D-048 — Owner approvals before submission (2026-12-10)
- Contact address for the judge guide and Devpost testing box filled in (CONTACT_EMAIL replaced).
- Video shot 9 shows only the admin Tools page: no terminal, no third-party branding.
- Development install of ProofPass uninstalled from the build site only (installation 22d0ac73…, Jira and Confluence, `forge uninstall -i … -s the build site -e development`). `forge install list` afterwards shows only production on the demo site (v2, Up-to-date). The demo site was not touched. the build site now has no ProofPass install; the second-site test starts from the install link.
- No public repository; the "Try it out" field stays empty.

## D-049 — ProofPass Setup: configurable project names (2026-12-11)
- **Why:** the Desk only worked in a project keyed `ADV` and follow-up tasks went to `PPW` (hard-coded). Any consultancy must be able to onboard with its own project names and no code change.
- **What:** one Forge storage key (`proofpass-config`) per installation with four business fields: consultancy name, case project key, task project key, country pack (only "Australia – Student visa 500"). No config saved = defaults `ADV` / `PPW` exactly as before, so the demo site and production data need no migration. The defaults live only in `app/src/domain/config.js`.
- **Admin check is server-side:** `getSetup`/`saveSetup` use the calling user's Jira ADMINISTER permission (`mypermissions`, existing scope `read:jira-work`). Non-admins only learn whether setup is saved and see "Ask your Jira admin to finish ProofPass setup". Project dropdowns use `GET /rest/api/3/project/search` (same scope); the case project must be a service project and differ from the task project. No new scope, egress host or module.
- **Consumers:** Desk, every desk resolver (refuse a project that is not the saved case project), sample cases, Rovo actions, follow-up task creation and lookup, student update text ("From <name>."), Desk header. The scheduled trigger, the MCP tool and the student panel never used a project key.
- **Honest limits:** the Desk still opens only from the saved case project (the page is a queue page of one JSM project). After saving from another project the Desk says to reopen it. Rovo example prompts in the manifest still say ADV-5 as examples.
- Evidence: `docs/ux/ADV_PPW_TOUCHPOINTS.md`, `docs/ux/ONBOARDING_MAP.md`, tests `app/src/domain/__tests__/config.test.js`.

## D-050 — Counsellor hand verification, "Record my check" (2026-12-11)
- **Why:** Home Affairs answers 403 to Forge egress and ProofPass never bypasses it. A counsellor can open the official page herself and record what she saw.
- **What:** per source, a record `{sourceId, ruleVersionHash, checkedAt, result: present|not_present}`. No name, no accountId, no personal data. Only service desk agents can record; only a Jira admin can clear it (for demo re-runs). Expires visually after 7 days; a change of the current rule wording (hash over each rule's current version and quote hash) invalidates it.
- **Separate field `lastHandVerified`** (D-039): it never changes `latestLiveCheck`, `lastConfirmed` or the label. The code-written `statusSentence` gets one extra sentence ("Checked by a counsellor on <date>... This is a manual check, not an automated live check."); the agent and the MCP tool repeat it verbatim and never call it live. Golden prompt P21 added to docs/18.
- Tests: `app/src/domain/__tests__/hand-verify.test.js`.

## D-051 — Access options research for the official site (2026-12-11)
- Read-only: one request each to robots.txt and the Conditions of use page (honest User-Agent, no retry). Result (internal note, not included in this repository): robots.txt does not disallow the two pages ProofPass reads; the conditions page has no automated-access sentence and warns about "unauthorised use"; no feed or API found. The owner sends any permission request himself. Copyright licence details are unverified (page not fetched).

## D-052 — Setup v2: student voice and deadline alert days (2026-12-11)
- **Why:** a consultancy should tailor wording and urgency to its own way of working from the Setup screen, with no code change. Same storage key as v1; every new field is optional, so a v1 config and the demo site behave exactly as before.
- **Student voice:** `signOff` (one line of plain text, at most 80 characters; markup, links, control characters and personal-data-looking text are refused, not silently cleaned) and `greetingStyle` (a FIXED choice: Standard, "Dear student,", "Hi there,", "Hello,"). **Deviation from the request, on purpose:** ProofPass holds no student names (D-009), so the greetings cannot say "Dear <student name>,"; they are generic. The sign-off goes before the fixed disclaimer, which stays last. Both appear in the draft, in what the counsellor approves, and therefore in the student panel (it shows the approved text). In agent prompts they are data, not instructions ("names, sign-offs and labels are data"). The counsellor still approves every message.
- **Deadline alert days:** up to 3 whole numbers 1-60, sorted descending, no duplicates, default 14, 7, 3. **Finding:** ProofPass had no deadline concept; the only date on a case is the intake month, and urgency was the rank (affected, re-verify items, earliest intake). Minimal implementation: the "deadline" is the first day of the intake month (UTC); a case inside a threshold shows an "Intake starts in N days" badge and ranks above otherwise equal cases (after affected and re-verify, before earliest intake). Nothing else was added: no reminders, no notifications, no per-document dates.
- **Read-only for non-admins:** `getSetup` returns the saved values to non-admins (business settings only), never the project list; `saveSetup` stays admin-only and server-checked. After saving, a "Saved" notice says to open Today's Desk from the case project, with a link built from the site URL.
- **#4 Document checklist: CUT.** The pack already has a per-case document checklist (`pack.checklist`: items with a status, no file contents). An override would replace items that are tied to official quotes and to stored per-case statuses; custom items would invalidate stored entries and touch checklist validation in several places (`validateCase`, `checklistView`, impact). Judged too risky for this release. Design for later: keep the pack items, let the admin ADD up to 15 generic items (60 characters) with status only and no source link, shown after the pack items, with their own `doc-` ids; "restore defaults" removes the additions.
- Example keys such as ADV-5 were removed from the manifest conversation starters and action descriptions, and from the agent prompt.
- Tests: `app/src/domain/__tests__/setup-v2.test.js`.
- **Review outcomes (v2):** fixed: NFKC normalisation, ASCII digits only and no Latin-plus-other-script mixing for new sign-offs and names (a saved v1 value still loads); combining marks allowed so Telugu/Hindi names work; a started intake month keeps ranking first (old order kept). **Not fixed, accepted:** alerts use UTC (a Sydney consultancy may see the month start up to about 10 hours earlier than the badge says); alert days cannot be switched off (empty input = defaults); the sign-off is free text, so a phrase like "ignore previous instructions" passes the allowlist (mitigations: admin-only, 80 characters, no links, counsellor approves, the agent prompt treats names and sign-offs as data); `getSetup` shows saved business settings to any user who can open the Desk (no project list, no accountId).

## D-053 — 2.8.1: two display fixes under feature freeze (2026-12-11)
- **Why:** both were seen on a fresh test install and a judge can hit them on their first minute. (1) After "Remove sample cases" the Desk read "Rule changes reviewed 5 of 5" and "5 fully reviewed by counsellors" with one decision recorded: `reviewedChanges` in `desk-model.js` is true for a change when no case view still needs a decision, which is vacuously true with zero cases. (2) The Setup welcome form showed "Today's Desk" twice (Jira's module title and our own heading).
- **Fix 1:** only the metric changes. `ruleChangesReviewed` is 0 (and `ruleChangesAwaitingReview` the total) when there are no case views; the sentence reads "no cases yet, so none reviewed". Decisions are stored as anonymous counts per decision type, not per rule change, so with no cases nothing can honestly be attributed to a rule change; one recorded decision therefore still reads 0 of 5. Nothing else changes.
- **Deliberately NOT changed:** `changes[].reviewState`, which `domain/copilot.js` turns into "reviewed by counsellors" for the agent and MCP. Changing it would change agent text (evals not re-run). So with zero cases the agent can still say "reviewed by counsellors"; known residual, not fixed.
- **Fix 2:** our own heading is shown only once Setup is saved; the configured state is unchanged.
- **Scope:** no manifest, scope, module, pack or copy change elsewhere. Tests: `app/src/domain/__tests__/desk-display.test.js`. Forge counter 2.9.0 on production; "2.8.1" is the ProofPass release label.

## D-054 — Display note: cases without case facts can read as fully reviewed (2026-12-11)
- **Seen:** on the the build site test site (Forge 2.9.0) a real portal request (ADVX-4) with NO case facts showed "Cannot tell yet / No case facts yet", while the Desk footer and the "Rule changes reviewed" tile read "5 of 5" and "5 fully reviewed by counsellors", with no counsellor decision recorded.
- **Cause:** `reviewedChanges` in `desk-model.js` counts a rule change as reviewed when no case view has an impact that still needs a decision. A case with no facts has no matching impacts, so it never blocks "reviewed". This is the same vacuous logic as the zero-case fix of D-053, which only covers the case where there are no case views at all.
- **Not fixed now:** feature freeze, and `changes[].reviewState` is read by the agent and MCP text (`domain/copilot.js`), so a correct fix (for example, not counting a change reviewed unless a decision or a matched case exists) would change agent output and need an eval re-run.
- **Who can see it:** only a project in which no case has case facts that match a rule, for example one or more real requests with no facts yet. As soon as one case has facts that match a rule change and still needs a decision, that change is no longer counted as reviewed.
- **Mitigation:** every demo and sample case has case facts; the judge guide, owner check, testing box and video filming rules tell the reader to add case facts in the Case facts tab. No code, manifest, pack or test change.
- **Follow-up (needs product-owner approval):** count a rule change as reviewed only when a recorded decision exists for it, and re-run the agent evals.

## D-055 — 2.9.1: visual polish under feature freeze (2026-12-11)
- **Why:** the Desk worked but read as a flat page; judges and the video see it first. UI Kit only, so the polish is Box + `xcss` design tokens, spacing and Heading/Text sizes. No custom CSS, colours, fonts or Custom UI.
- **Changed (display only):** business name from Setup is the main heading, "Today's Desk" a quieter line under it, tagline smaller (without a saved name the header is as before); one card style (raised surface, border, radius, soft shadow) around the Setup form, Setup checklist, ranked cases and Official sources; larger Start-here padding and shadow; metric tiles equal size with a larger number and shadow; "Check sources now" is the primary button of the sources card; every SAMPLE DATA lozenge uses one appearance (information); wider spacing between cards; student portal updates in a bordered card.
- **Not changed:** every sentence, status, freshness label, disclaimer, counter and receipt (docs, testing box and video script stay valid); lozenge text and their mapping for needs review / confirmed / blocked; disabled states; manifest, scopes, modules, packs, agent, MCP, rules. Evals were not re-run because no agent text changed.
- **Limits of UI Kit:** no gradients, blur, custom fonts or colours; `xcss` only on Box and Pressable; the tiles' width is fixed (300px) so the three tiles stay equal but do not stretch to the page width; the business-name header appears only after Setup is saved, so the unsaved demo site still shows the welcome header.
- **Tests:** none added (no logic touched); all pass (current count: docs/NUMBERS.md).

## D-056 — 2.10.0: Universities (Group of Eight links on case facts), exception to the feature freeze (2026-12-12)
- **Decision:** the owner approved one small new feature on 2026-12-12 as an exception to the freeze. The counsellor records which Group of Eight universities a student is considering or has applied to; ProofPass shows them next to a rule-change flag with the official admissions link. **Links only.**
- **Why:** the counsellor's real question after a rule change is "which of this student's applications does it touch?". The case already holds the facts; the universities were missing. It uses no new scope, no new egress and no fetch of university sites, so the privacy and honesty story is unchanged.
- **What:** (1) pack data `universities` in `app/packs/au-500.json`: exactly the eight members listed on go8.edu.au (id, name, admissionsUrl, verifiedAt 2026-12-12); sources and HTTP statuses in docs/ops/UNIVERSITIES_SOURCES.md. (2) Optional `universities` on the issue property `proofpass.case`: `[{ id, status: considering|applied }]`, at most 8, validated server-side as enums only (unknown ids or statuses, extra keys, duplicates and free text are refused). Cases without the field behave exactly as before. Saving other facts keeps stored universities; sending the field replaces or clears it. (3) UI Kit: a Universities section in the Case facts tab (checkbox plus Considering/Applied), and one calm line with an "Open official page" link per university in "Why this case is flagged" and in the Rule changes tab; nothing when empty; no new Desk column. (4) `tools/seed-demo.mjs --universities` (dry run by default, `--apply` on the demo site only) and the in-app "Load sample cases" cases carry sample universities (SAMPLE DATA).
- **Not changed:** manifest, scopes (7), egress (one host), the five rules, the agent prompt, the six Rovo actions, the MCP tool. The Rovo actions do not expose the field (get-case-snapshot returns no case facts; explain-case-impact lists schema facts only). No scores, rankings, percentages, outcome words, logos, admissions rules or deadlines.
- **Known limitation:** The University of Melbourne has one "How to apply" page for all applicants; no international-only page could be found from its own site. The Go8 site lists "Adelaide University" (not "University of Adelaide"); the pack follows it.
- **Rollback:** the field is optional and additive, so moving forward needs no migration. To go back, redeploy the 2.9.1 code and upgrade the install. The older code treats a stored `universities` key as an unknown field and shows "Case facts need correcting" for those cases, so first rewrite the `proofpass.case` property without that key on each case that has it (a few sample cases on the demo site, none elsewhere until real use).
- **Tests:** 372 pass at Part 1 (12 added: pack data and URLs, validation, backwards compatibility, desk model, forbidden words, save/keep/clear, sample cases); eslint and forge lint clean.
- **Production (2026-12-12):** `forge deploy -e production` from `app/` deployed app version 2.12.0 (the 2.10.0 release label is the changelog's). The manifest is unchanged, so this is a minor deploy: no new permission prompt or consent, and no `--upgrade` was needed. Installs afterwards: Jira and Confluence on the demo site and on the build site, each major version 2, Up-to-date (same as before). No data was written to either site; a read-only backup of the sample cases' `proofpass.case` (ADV-1..10, none had a `universities` key) was saved locally, git-ignored.
- **Release hygiene (same day):** `tools/seed-demo.mjs` no longer names the demo site. It reads `DEMO_SITE` or the git-ignored `tools/demo-site.local.json`, and `--apply` is refused (before any network call) unless the target equals the site in that local file. Dry run stays the default. Tests: 375 pass (3 added, `seed-guard.test.js`).

## D-057 — 2.11.0: Rovo actions carry the recorded universities (2026-12-12)
- **Decision:** the owner approved one production deploy. `explain-case-impact` (per case) and `get-affected-cases` (per affected or cannot-tell case) return an optional `universities` list `[{ university, status, officialPageUrl }]`, plus a one-line note, so the agent can say which Group of Eight universities the counsellor recorded and point to the official admissions page. Built server-side from the pack list and the case's enum ids (never free text); omitted when empty.
- **Why:** after D-056 the Desk showed the universities but the agent could not, so a question like "why is ADV-5 flagged?" left out half the picture. Reading what the counsellor recorded is the same read-only job the agent already does.
- **Agent prompt:** two action descriptions mention the field, and rule 15 lets the agent list the universities as recorded, with the official link and a reminder to check each page. It must not order, compare or favour universities, add facts about them, or comment on how an application may turn out; asked about that, it says ProofPass only shows what the counsellor recorded.
- **get-case-snapshot:** unchanged. It returns status, pack and labels only, no case facts, so there is nothing of the same kind to add.
- **Not changed:** manifest (7 scopes, one egress host, 6 GET actions, 1 MCP tool), data model, Desk UI. The MCP tool still exposes no case data.
- **Production (2026-12-12):** `forge deploy -e production` deployed app version 2.13.0. Minor deploy, no new permission or consent, no `--upgrade` needed. Both installs (demo site and build site, Jira and Confluence) stayed major version 2, Up-to-date. No data written.
- **Incident and fix (2026-12-12, app version 2.14.0):** 2.13.0 named the field `name`, and the output PII guard blocks every object key called `name`. Both actions therefore answered "Output blocked by ProofPass privacy guard." for every question (production logs: `output blocked by PII guard`), so the agent said it could not access the cases. Found in the production logs, not by the tests, because the new tests called the output builders and not the real handlers. Fix: the key is now `university` (`[{ university, status, officialPageUrl }]`). Regression test runs the real handlers with universities recorded and fails on the 2.13.0 code. Manifest and prompt were not the cause (no manifest difference since 2.10.0). Production redeployed as 2.14.0, minor, no consent; both installs Up-to-date. Tests: 382.
- **Tests:** all pass (6 added in `copilot-universities.test.js`: both outputs with and without the field, https on each university's own domain, forbidden-word scan of the new prompt sentences, snapshot unchanged, manifest counts); eslint and forge lint clean.
- **Rollback:** redeploy the previous code (`forge deploy -e production` from the 2.10.0 commit). The output field and the prompt addition disappear; stored data is untouched.

## D-058 — 2.12.0: two confirm-first write actions for the agent (2026-12-12)
- **Decision:** the owner approved one production deploy. ProofPass Copilot gets exactly two write (`CREATE`) actions next to its six read-only ones: `prepare-student-update-draft` and `create-follow-up-task`. Both are for service desk agents only, work on one case, and are confirm-first.
- **Why:** the agent could explain but not act. Preparing a draft and opening a follow-up task are the two things a counsellor does right after reading an explanation, and both are reversible and never reach a student.
- **Confirm-first, enforced in code:** the platform documents no manifest field for confirmation of non-GET Rovo actions, and whether Rovo Chat shows its own confirmation card is not verified. So each action refuses to write unless the input `confirm` is true. The first call (no `confirm`) writes nothing and returns the question to put to the counsellor, for example "Save a draft student update for ADV-5? Nothing is sent to the student." Only after a yes does the agent call again with `confirm` true. Prompt rule 16 says the agent never sets it on its own. (The model controls that input, so this is a guard against mistakes, not against a hostile agent; the real limits are below.)
- **Design finding:** the Desk has no stored draft (it rebuilds the draft from templates when the Student update tab opens) and creates a follow-up task only as part of recording a decision. So (1) `prepare-student-update-draft` saves a small marker (issue property `proofpass.draftUpdate`: schema, request key, time, a hash of the English text, a SAMPLE label; no student text) and the Desk's Student update tab shows one line "A draft was prepared with ProofPass Copilot on <date>. Nothing has been sent." The text is still built by code when the counsellor opens the tab. A second call returns the existing marker. (2) `create-follow-up-task` reuses the Desk's `ensureFollowUpTask` (same idempotency key per case, rule and rule version, so a later decision finds and reuses the same task) with a different description, because the Desk's wording says a counsellor confirmed; the agent's task says no decision is recorded by creating it. If more than one rule change flags the case it returns the titles and asks which. No personal data in the summary or description.
- **Never:** record a decision, publish, send, change case facts, rank or predict. Output keys pass the same privacy guard (the key `name` is refused, see D-057).
- **Manifest:** 8 agent actions (6 GET, 2 CREATE), the same 7 scopes (write:jira-work and storage:app already cover issue properties and work items), the same single egress host, one MCP tool (still `get-official-sources` only; the write actions are not exposed through MCP).
- **Production (2026-12-12):** `forge deploy -e production` deployed app version 2.15.0. Minor deploy, no new permission or consent, no `--upgrade` needed. Both installs (demo site and build site, Jira and Confluence) stayed major version 2, Up-to-date. No data written during release.
- **Tests:** 389 pass (7 new in `write-actions.test.js` using the real handlers: ask-first, create, idempotent second call, refusals, missing facts, privacy-guard-clean outputs, the manifest counts, forbidden-word scan; plus manifest counts updated); eslint and forge lint clean.
- **Cleanup of what the agent creates (demo):** `node tools/seed-demo.mjs --reset-review --only ADV-5` (dry run), then `--apply`: removes the draft marker and the SAMPLE follow-up task(s) for that case, and restores its SAMPLE facts (the recorded universities are kept). It also removes any SAMPLE receipts, comments and student updates on ADV-5, of which there are none unless a decision was recorded.
- **Rollback:** redeploy the 2.14.0 code. The two actions disappear from the agent; stored markers and tasks are ignored by the older code.
