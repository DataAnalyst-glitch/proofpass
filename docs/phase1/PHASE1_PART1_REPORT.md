# Phase 1 Part 1 report — case model, AU-500 pack, engine, PHASE 1 PREVIEW

**Date:** 2026-12-08. **App:** development v4.3.0 (major 4: new scope). **Sites:** the demo site (primary, installation e51131a2…) and the build site (fresh-install test, 22d0ac73…), both Up-to-date.
**the build tracker:** build task 21 case model · build task 22 pack · build task 23 engine · build task 24 seed + expected vs actual · build task 25 preview view + deploy (epics build task 2 / build task 3).
**Principle:** code decides, AI explains. No AI is used anywhere in this part.

## 1. What was built
| Area | Files |
|---|---|
| Case model (issue property `proofpass.case`, D-014) | `app/src/engine/case.js`, `caseSchema` in the pack, resolver `saveCaseFacts` (asUser, explicit action only) |
| Evidence capture + verification | `tools/fetch-pack-evidence.mjs`, `tools/build-pack.mjs`, `app/packs/evidence/*.txt` + `manifest.json` (sha256) |
| AU-500 pack v1.0.0 | `app/packs/au-500.json` → `app/src/packs/au-500.pack.js` (generated) |
| Engine (generic) | `app/src/engine/{text,conditions,case,pack,evidence,changes,impact,index}.js` |
| Orchestration | `app/src/resolvers/impact-core.js`, resolvers `runImpactCheck` / `saveCaseFacts` in `resolvers/desk.js` |
| SAMPLE cases | `app/packs/au-500.sample-cases.json` (facts + hand-written expected impact), `tools/seed-demo.mjs` (extended, idempotent) |
| PHASE 1 PREVIEW | `app/src/frontend/desk.jsx` — "Run impact check" table |

## 2. Official sources (fetched with local Node, dev tooling; no fetch was blocked)
| Snapshot | Label | URL | v2 sha256 (12) | chars |
|---|---|---|---|---|
| AU500-S1-live | OFFICIAL SOURCE | immi.homeaffairs.gov.au/…/student-500 | 9d6a8438cd9e | 94 653 |
| AU500-S2-live | OFFICIAL SOURCE | immi.homeaffairs.gov.au/…/changes-to-student-visa-application-rules-500-590 | 74a8a5f131c9 | 1 255 |
| AU500-S1-archived-20260915 | ARCHIVED SNAPSHOT (archived 2026-09-15T08:35:37Z) | web.archive.org/web/20260915083537/…/student-500 | e85cccdc599a | 77 198 |

Re-fetch check (`--check`) gave identical hashes. The qa-verifier independently re-fetched all three and got identical hashes.

## 3. Rules (all 15 quotes machine-verified ✓ by build-pack; independently re-verified ✓ by qa-verifier)
| ruleId | title | versions | effectiveFrom | conditions | quote (first 80 chars) | verified |
|---|---|---|---|---|---|---|
| AU500-R1-ONSHORE-LODGEMENT | Review lodgement location for an application made in Australia | archived, live | 2026-10-02 | applicationLocation eq onshore | A: You can be in or outside Australia when you apply for the visa and when we decid… / L: From 2 October 2026, most Student visa applications must be lodged outside Austr… | ✓ |
| AU500-R2-FURTHER-STUDENT-VISA-ONSHORE | Review further Student visa application by a current Student visa holder in Australia | archived, live | 2026-10-02 | applicationLocation eq onshore AND currentVisa eq student-500 | A: (same as R1, see D-018) / L: From 2 October 2026, new rules apply to current Student visa holders who want to… | ✓ |
| AU500-R3-CURRENT-VISA-LIST | Review current visa subclass against the official in-Australia visa list | archived, live | 2026-10-02 | applicationLocation eq onshore AND currentVisa eq other | A: You can apply in Australia if you hold a substantive visa except for one of thes… / L: If you hold a visa as a primary or secondary holder on the list below you cannot… | ✓ (needs_counsellor_confirmation) |
| AU500-R4-INCLUDE-FAMILY | Review inclusion of family members in the application | archived, live | 2026-10-02 | includesFamily eq true | A: You can include family members when you lodge your visa application. / L: From 2 October 2026, new rules apply to including family members in Student visa… | ✓ |
| AU500-R5-SUBSEQUENT-ENTRANT | Review plans for family members to join later as subsequent entrants | archived, live | 2026-10-02 | includesFamily eq true | A: Your family members can also apply as a subsequent entrant (at a later time, sep… / L: Your family members cannot apply as a subsequent entrant (at a later time, separ… | ✓ (needs_counsellor_confirmation) |

Review note AU500-N1-TRANSITIONAL (S1 live): "Applications lodged before 2 October 2026 will continue to be assessed under the rules…". Four S2 corroboration quotes are also verified.
Every archived quote is absent from the live page, and every live quote is absent from the archive (qa-verifier), so each pair is a real change.

**needs_counsellor_confirmation and why:**
- **R3:** the case records `currentVisa: "other"` without a subclass, so the official list cannot be matched automatically. The live list also sits under the heading "Eligible visas", while the text says holders of listed visas cannot apply in Australia.
- **R5:** the live page says family cannot apply as subsequent entrants "in any circumstance". It still contains other subsequent-entrant wording, plus transitional wording for pre-2-Oct applications, and the case does not record whether an earlier application exists.

## 4. Expected (printed before the engine ran) vs actual (live resolver, demo site)
MATCH = affected by a rule change, needs counsellor review. The expected table was printed by `node tools/seed-demo.mjs --expected` before any engine run.

| Case | location / visa / family | Expected case | R1 | R2 | R3 | R4 | R5 | Actual (live 2026-12-08T01:56:32Z) |
|---|---|---|---|---|---|---|---|---|
| ADV-1 | offshore / none / false | not matched | - | - | - | - | - | not matched ✓ |
| ADV-2 | onshore / student-500 / false | MATCH | M | M | - | - | - | R1+R2 ✓ |
| ADV-3 | offshore / none / true | MATCH | - | - | - | M | M | R4+R5 ✓ |
| ADV-4 | onshore / other / false | MATCH | M | - | M | - | - | R1+R3 ✓ |
| ADV-5 | onshore / student-500 / true | MATCH | M | M | - | M | M | R1+R2+R4+R5 ✓ |
| ADV-6 | offshore / none / false | not matched | - | - | - | - | - | not matched ✓ |
| ADV-7 | unknown / none / false | unknown | U | - | - | - | - | unknown, missing applicationLocation ✓ |
| ADV-8 | offshore / unknown / null | unknown | - | - | - | U | U | unknown, missing includesFamily ✓ |
| ADV-9 | offshore / other / false | not matched | - | - | - | - | - | not matched ✓ |
| ADV-10 | onshore / unknown / false | MATCH | M | U | U | - | - | R1 match, R2/R3 unknown (missing currentVisa) ✓ |

Live summary line: "Rule changes confirmed on the live page: 5; unconfirmed: 0. Cases: 10, needing review: 5, cannot tell yet: 2." `forge logs` showed `runImpactCheck pack=AU-500 changes=5 unconfirmed=0 cases=10 matched=5 unknown=2` (counts only). The same equality is asserted offline in `src/packs/__tests__/au-500.test.js` and `src/resolvers/__tests__/impact-core.test.js`.

## 5. Tests and gates
- `npm test` (pack `--check` + all suites): **195 tests, 195 pass, 0 fail**; "OK: 15 quotes verified; generated module up to date".
- `npm run test:coverage`, lines / branches: engine + impact-core **99.74 / 91.97** overall (every file ≥ 98.7% lines). Target ≥ 90% lines: **met**.
- `eslint`: clean. `forge lint`: "No issues found" (the first run flagged only MAJOR_VERSION_RULE for the scope change, approved for development per D-012).
- Truth tables: every operator × known values; every operator × {undefined, null, "unknown"}; Kleene all/any 3×3; nested groups.
- No-country test: `src/engine/*.js` fails on AU/Australia/Home Affairs/immi./subclass/UK/gov.uk/student-500.
- Idempotency: seed re-run "created this run: 0"; ChangeEvent ids are stable and the first `detectedAt` is kept (unit test).

## 6. Deploy / install
- `forge deploy -e development --approve MAJOR_VERSION_RULE` → **4.0.0** (new scope). `forge install --upgrade` on both sites (Jira: "Upgrade complete!"; Confluence: already latest).
- **4.1.0** fix (minor): the archived evidence date now shows when the page was archived (2026-09-15), not our capture date. The live re-check shows "ARCHIVED SNAPSHOT (archived 2026-09-15)".
- **4.2.0**: security hardening (§11). **4.3.0**: the preview now shows each live source check result (status and error), so a failed check is visible and not just counted.
- `forge install list`: both installations at major 4, Up-to-date (minor versions roll out automatically).

## 7. Scopes
| Scope | New? | Why |
|---|---|---|
| `write:issue.property:jira` | **new** (granular, Beta) | PUT `proofpass.case` issue property (D-015). Narrower than classic `write:jira-work` |
| `read:jira-work` | existing | JQL search with `properties=proofpass.case`, GET issue property |
No new egress: runtime fetch remains immi.homeaffairs.gov.au only.

## 8. Security / privacy
- qa-verifier (pack): **READY**. It found a weak test regex, which is fixed (`refus\w*`).
- security-reviewer: **PASS** (no CRITICAL/HIGH), see §11.
- D-009 holds. KVS gets only public `rulever:*` / `change:*` records (unit test asserts no ADV key, facts or SAMPLE label in KVS). Logs carry counts only. Summaries are never returned by the impact check.
- Case facts reject personal-data keys and unknown keys, and accept enums only.

## 9. Follow-ups
- `saveCaseFacts` has no UI yet (Part 2). It is reachable only from the agent-only queue page, and build task 17 (server-side agent check) is still open.
- R5 fires whenever R4 does (`includesFamily` merges "now" and "later"); splitting the fact is an owner decision (D-018).
- JQL search lag on the demo site may hide brand-new requests for a short time (the D-013 finding).
- `granular write:issue.property:jira` is Beta (D-015).

## 10. OWNER CHECK (PHASE 1 PREVIEW, do it with OWNER CHECK D)
1. Open the demo site/jira/servicedesk/projects/ADV/queues, then select **Today's Desk** in the sidebar.
2. Check that the **PHASE 1 PREVIEW** label is visible, then press **Run impact check** **once**. If "Live source checks" shows FAILED (403), stop: Home Affairs is blocking Forge egress (§12), so the result correctly shows 0 changes. Try again later.
3. Check the summary line reads "confirmed … 5; unconfirmed: 0. Cases: 10, needing review: 5, cannot tell yet: 2".
4. Compare the rows with the table in §4. ADV-1/6/9 should be "Not matched", ADV-7/8 "Cannot tell yet", and R3/R5 rows should carry "Needs counsellor confirmation".
5. On one ADV-2 row, open both evidence links. The OFFICIAL SOURCE link opens the live Home Affairs page, and the ARCHIVED SNAPSHOT (archived 2026-09-15) link opens the Wayback copy. Confirm that no row says "eligible", "ineligible" or anything about an outcome.

## 11. Security review (security-reviewer: PASS, no open CRITICAL/HIGH)
| # | Sev | Finding | Status |
|---|---|---|---|
| M1 | MEDIUM | Quadratic regex time on untrusted HTML in `engine/text.js` (5 s on 175 KB pathological input); no body size cap; body read outside the timeout | **Fixed in 4.2.0:** linear `indexOf` scanners (output byte-identical on all 3 real pages, so hashes are unchanged); `MAX_HTML_CHARS` 3,000,000 refused before parsing; timeout now covers the body read; regression test (1 MB of each pathological pattern takes < 1 s) |
| M2 | MEDIUM | build task 17 (server-side agent check plus cooldown) now guards a write path (`saveCaseFacts`) | **Open, build task 17, Part 2.** It **must ship before** any Part 2 UI calls `saveCaseFacts`. Current mitigations: asUser PUT (Jira enforces Edit Issues), project key from context, key bound to the project, allowlist validation, agent-only queue page |
| L1 | LOW | Invalid-property error text echoed key names to the UI | Fixed: only `errorCount` is returned |
| L2 | LOW | `key in facts` accepted inherited names | Fixed: `Object.hasOwn` (+ test) |
| L3 | LOW | Size cap was applied after validation | Fixed: 2 KB and 32-key caps are checked first (+ test) |
| L4 | LOW | Search fetched `summary` unnecessarily | Fixed: `fields=status` |

## 12. BLOCKER: Home Affairs returns HTTP 403 to Forge egress (stop point c)
- **What:** live runs at 02:02:45Z (v4.2.0) and 02:04:52Z (v4.3.0) show `AU500-S1 FAILED (403: HTTP 403 or blocked/challenge page); AU500-S2 FAILED (403 …)`. `forge logs`: `changes=0 unconfirmed=5 cases=10 matched=0 unknown=0`. A local Node fetch made at the same time returns HTTP 200, not blocked.
- **Cause (most likely):** the site is refusing Forge egress after repeated checks in a short window (Phase 0 checks, plus 4 impact runs this session, each fetching 2 pages of about 1.4 MB). It is not a code regression: the 403 comes from the server, and the identical code path passes offline.
- **Behaviour:** correct and fail-closed. No change is claimed, no case is matched, and every rule is shown as `check_failed`.
- **Not done (per stop rule):** no retries and no workaround (for example a different User-Agent or proxy).
- **Owner:** product owner (decision) / Claude Code (implementation).
- **Next action:** wait for the block to clear, then run OWNER CHECK step 2 once. For demo reliability, decide whether Part 2 should show the **last confirmed** ChangeEvents from KVS (they carry `lastConfirmedAt`) when the live check fails, labelled "last confirmed <time>; live check failed" (relates to build task 20, lastSuccessful vs lastAttempt), and should add the cooldown (build task 17).
