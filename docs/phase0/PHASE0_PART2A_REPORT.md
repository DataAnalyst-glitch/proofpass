# Phase 0 — Part 2A Report (the build tracker tracking, negative portal test, official-source fetch, Confluence write)

**Date:** 2026-12-08 · **Author:** Claude Code (Opus 5.5); owner checks by Venkat Pathuri
**Site:** the build site · **App:** `ari:cloud:ecosystem::app/d6096dee-2356-4cb9-8dd5-cf091e5756f5` · **Env:** development · **Version:** 3.0.0
**the build tracker:** build task 12 (Part 2A), build task 14 (negative portal test). Part 2B (rovo:agent/action) not started; rovo:mcp deferred (D-011).

## 1. Kill-criteria table

| Spike | Result | Evidence | docs/08 fallback if FAIL |
|---|---|---|---|
| the build tracker build tracking live | **PASS** | Project the build tracker "ProofPass Build" (id 10002, company-managed Kanban, board 2) created via REST. Epics build task 1..10 (one per docs/08 phase), tasks build task 11..14. `tools/p360.mjs` list/create/transition/comment used for every write. | n/a (would have been a manual click path) |
| Negative portal test (non-participant sees nothing) | **PASS** (defense in depth) | Layer 1, live, Owner Check A (Edge InPrivate as student2): ADV-2 shows panel "… — ADV-2", Requests count 1; ADV-1 URL → JSM "No Access — You do not have permission to view this request."; panel never loads. Layer 2, unit test `non-participant (student2) on ADV-1 gets nothing` → response is only `{visible:false}`. | Public JSM comment |
| Forge fetch of official page + stable hash | **PASS** | Owner Check B: S1 and S2 HTTP 200; click 2 → same hashes, "yes". Forge logs: two invocations (`8f228279…`, `e63152d5…`) with identical hash prefixes. | Manual "check now" with pasted archived snapshot |
| Confluence page write by the app | **PASS** | Owner Check B: click 1 "Dossier create — page 491521, version 1"; click 2 "Dossier update — page 491521, version 2". REST read: PPDOS contains exactly one dossier page (491521) plus the auto-created space home page. | Static dossier page created once, linked from app |

## 2. Source table (from Confluence page 491521 v2, read via REST)

| Source | URL | HTTP | SHA-256 (normalised main text, parser `p0-text-v1`) | fetchedAt (UTC) |
|---|---|---|---|---|
| AU500-S1 | https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500 | 200 | `8f5c1e0d67fc601704dce949933fffa0107ebbb52e649b438752f4466e15596f` | 2026-12-07T23:18:59.217Z |
| AU500-S2 | https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/changes-to-student-visa-application-rules-500-590 | 200 | `7c4fe0af630f50446966ec09bf76476908cb515baae980dfaae41a324d1bac38` | 2026-12-07T23:19:01.163Z |

Hash stability: the first check (23:17:47Z) and a later check (23:19:00Z) gave identical hashes for both sources. `robots.txt` (fetched 2026-12-08) does not disallow `/visas/`. There were no 403/429/503 responses or challenge pages, so stop point (d) was not triggered.

### Archived S1 snapshot (Wayback CDX, local dev tooling only; archive.org NOT in the manifest)
CDX query: `https://web.archive.org/cdx/search/cdx?url=immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500&to=20261001235959&output=json&filter=statuscode:200&limit=-5`

| Timestamp (UTC) | AEST (UTC+10) | Length | Note |
|---|---|---|---|
| 20260910152218 | 11 Sep 01:22 | 160574 | pre-change |
| **20260915083537** | 15 Sep 18:35 | 160763 | **Recommended `ARCHIVED SNAPSHOT` for Phase 1:** https://web.archive.org/web/20260915083537/https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500 |
| 20261001135951 | 1 Oct 23:59 | 235100 | last capture before 2 Oct AEST; size jump suggests content already changed or the page was redesigned, so verify before use |
| 20261001140121 | 2 Oct 00:01 | 238498 | after 2 Oct AEST |
| 20261001180038 | 2 Oct 04:00 | 239113 | literally "latest before 2 Oct" in UTC, but **after** the change in Australian time, so not a pre-change snapshot |

Caveat: Wayback timestamps are UTC and the rule change date is Australian. Phase 1 must confirm the 15 Sep snapshot's content against the S2 change notice.

## 3. Manifest changes, scopes and egress

| Addition | Reason |
|---|---|
| `storage:app` | Forge KVS for source records (`source:AU500-S1/S2`) and the dossier page id; public metadata only (D-009) |
| `read:space:confluence` | `GET /wiki/api/v2/spaces?keys=PPDOS` to find the dossier space |
| `read:page:confluence` | `GET /wiki/api/v2/pages?space-id&title&body-format=storage` to find the existing dossier (idempotency) |
| `write:page:confluence` | `POST /wiki/api/v2/pages` (create) and `PUT /wiki/api/v2/pages/{id}` (update) |
| `permissions.external.fetch.backend: remote home-affairs-official` → `remotes.baseUrl: https://immi.homeaffairs.gov.au`, `operations: [fetch]` | Only allowed egress. The bare-domain form produced a `forge lint` "deprecated egress permission entries" warning, so the remote form is used. |
| `app.compatibility: jira required, confluence optional` | App works in Jira and calls Confluence APIs |

Unchanged: `read:jira-work`, `read:servicedesk-request`. **No Jira write scopes.** All scopes were confirmed with Forge MCP `get-api-required-scopes`.

Confluence writes use **asUser** (the counsellor who clicks is the author of record). Jira search stays asUser; portal reporter/participant lookups stay asApp.

## 4. Design notes
- `src/domain/sources.js`: allowlisted host check, main-text extraction (drops comments, script/style/noscript/template/svg/head, prefers `<main>`, then drops nav/header/footer/form/aside), entity decode, whitespace collapse, SHA-256, record builder with a fixed field list, block/challenge detection (401/403/429/503, captcha/challenge markers).
- `src/domain/dossier.js`: storage-format body with all values escaped, using SOURCES metadata plus record hash/status/time only. Personal-data fields on input are ignored. Write plan is create / update(next version) / noop.
- `src/domain/case-view.js`: portal decision with injected JSM lookups (testable); resolver supplies asApp lookups.
- Timeout 10 s per fetch; sources fetched sequentially; never retried.

## 5. Tests and checks
- `cd app && npm test` → **tests 35, pass 35, fail 0** (access 7, case-view 5, desk 6, sources 8, dossier 9).
- `npx eslint "src/**/*"` → clean.
- `forge lint` → only the expected `MAJOR_VERSION_RULE` approval (egress added); no errors or warnings after the remote-form fix.

## 6. Deploy / install evidence
- `forge deploy -e development --non-interactive` (v2.1.0, portal refactor) → "✔ Deployed".
- `forge deploy -e development --non-interactive` (v3) → failed: "The deploy failed due to 1 approval requested. Run forge deploy --approve MAJOR_VERSION_RULE".
- `forge deploy -e development --approve MAJOR_VERSION_RULE --non-interactive` → "✔ Deployed … with 1 approval acknowledged." Version 3.0.0 is "not eligible for the Runs on Atlassian program" (expected with external egress).
- `forge install --upgrade --the build site --product jira -e development --confirm-scopes --non-interactive` → additional scopes storage:app, read:space:confluence, read:page:confluence, write:page:confluence; egress immi.homeaffairs.gov.au; "✔ Upgrade complete!"
- `forge install --the build site --product confluence -e development --confirm-scopes --non-interactive` → "✔ Install in Confluence complete!"
- `forge install list` → installation `22d0ac73-…`, development, Jira (required) + Confluence, version 3, Up-to-date.

## 7. Test data created (all SAMPLE DATA)
- JSM customer "Test Student Two – SAMPLE DATA" (owner's +student2 email alias), added to ADV (HTTP 204). It was not listed by the customer API until activated; activated by the owner via the JSM invite.
- ADV-2 "SAMPLE DATA – Test Student Two – AU 500 case" (HTTP 201), reporter = student2.
- Confluence space PPDOS "ProofPass Dossiers" (id 458754), created via `POST /wiki/api/v2/spaces`.
- Confluence page 491521 "SAMPLE DATA – Source dossier: AU Student visa 500".

## 8. Findings for Phase 1 (recorded, not fixed)
1. **Dossier version churn (owner finding):** version 2 was created only because `fetchedAt` changed. Phase 1 rule: create a new Confluence version only when a source hash or status changes; otherwise noop. Keep "last checked" in Forge storage, not in the page body. Tracked as a the build tracker issue under build task 2.
2. **Archived snapshot timezone:** use 20260915083537 (see §2) after verifying its content.
3. **the build tracker workflow** lacks In Review / Blocked statuses (labels used meanwhile; D-010).
4. **Wayback/robots:** the S1 page is ~160–240 KB of HTML; extraction keeps hashes stable across fetches today, but the parser version must be bumped if extraction changes.

## 9. Security / privacy
- D-009 holds: KVS stores only `{sourceId, url, fetchedAt, httpStatus, contentLength, sha256, lastModified, etag, parserVersion, error}` and a page id. The dossier contains only public source metadata. A unit test proves personal-data fields are not rendered.
- Egress limited to one official host; no redirects to other hosts are allowed (Forge egress enforcement).
- No credentials printed or committed; REST calls via Node `fetch` reading `FORGE_EMAIL`/`FORGE_API_TOKEN` from the environment.
- qa-verifier / security-reviewer subagents not run (Part 2B scope per owner).

## 10. Commits
`04ccd56` the build tracker tracking + CLAUDE.md + D-009..D-011 · `5e46fa0` portal case-view refactor + negative unit test · `35e4edd` fetch/hash + Confluence dossier spikes · (this report commit).

## 11. Official sources consulted (2026-12-08)
- https://developer.atlassian.com/platform/forge/manifest-reference/permissions/
- https://developer.atlassian.com/platform/forge/runtime-egress-permissions/
- https://developer.atlassian.com/platform/forge/storage-reference/kvs/ and /kvs-api/
- https://developer.atlassian.com/platform/forge/app-compatibility/ and /add-support-for-jira-as-an-optional-atlassian-app/
- Forge MCP: `get-api-required-scopes` (Confluence v2 spaces/pages), `get-ui-kit-component-reference` (Button, ButtonGroup, Link).
- https://immi.homeaffairs.gov.au/robots.txt
