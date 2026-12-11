# AU500-S1 live-check block: analysis (2026-12-09)

Scope: investigate only. No pack data, hashes, quotes or evidence were changed. D-019 respected: 5 plain GET requests in total from this machine (S1, S2, robots.txt, 2 candidate pages), honest User-Agent `ProofPass-dev-tooling/0.1 (official source diagnosis, honest client, one request per URL)`, no retries, no spoofing, no proxies, no caches. No "Check now" was pressed, so the app made no new request to either source.
Important limit: my requests come from this PC, not from Forge egress. They show what an honest client sees from a normal address; they cannot show why Forge egress is refused.

## 1. Diagnosis: S1 versus S2
| | S1 `.../visa-listing/student-500` | S2 `.../visa-listing/changes-to-student-visa-application-rules-500-590` |
|---|---|---|
| Path | same host, same `/visas/getting-a-visa/visa-listing/` folder | same |
| Local honest GET (2026-12-09) | 200, 1,468,871 bytes, 0 redirects | 200, 1,311,006 bytes, 0 redirects |
| Headers | SharePoint site (`X-SharePointHealthScore`), `Cache-Control: private, max-age=179`, load-balancer cookie | same set, `max-age=75` |
| Bot-protection hint in headers or body | none (no challenge text, no `_abck`, no Access Denied) | none |
| Extracted text (app parser p1-text-v2) | 94,653 chars, sha256 `9d6a8438cd9e…` = identical to the build-time capture of 2026-12-08 | 1,255 chars, `74a8a5f131c9…` |
| From Forge egress | 403 (blocked) on 2026-12-08 at 02:02, 02:04, 02:40, 02:47, 23:21 | 403 on 12-08 early, then 200 at 23:21 |
`robots.txt` (200) does not disallow `/visas/`.
What differs: only size and cache lifetime. Both pages sit on the same host and path folder. S1 is the larger, more requested page; that is a guess, not evidence. Nothing I could observe explains a block of S1 only. A plausible cause is a rule on the site's edge based on the requesting address range or request rate (the first 403s followed 4 impact runs in a short window, Phase 1 Part 1 section 12). That is a hypothesis, not a finding.
Lead worth watching: `forge logs -e development` shows a scheduled run at 2026-12-09 05:22Z with `attempted=2 ok=2 failed=0`. This installation's Desk still shows S1's latest attempt as 2026-12-08 23:21 blocked, so that run was most likely the other installation (pvenkat) of the same app. If so, S1 was readable from a different install. I did not look at pvenkat. Unverified: the log lines carry no site id. Test: this site's next scheduled run is due about 2026-12-09 23:21Z; check its log line.

## 2. Other official URLs with the same S1 content?
Tested with the app's own parser (`extractSearchableText`, `containsQuote`) against the 6 S1 checklist quotes in the pack:
| Candidate | HTTP (1 honest GET) | Pack quotes found | Verdict |
|---|---|---|---|
| `https://www.studyaustralia.gov.au/en/plan-your-move/your-guide-to-visas/student-visa-subclass-500` | 200, 16,762 chars | 0 of 6 | Different text (a summary). Also a new host: needs a new egress remote in the manifest (new permission, install upgrade) and a pack allowlist change. Not the same rule text. |
| `https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500/genuine-student-requirement` | 200, 5,656 chars | 0 of 6 | Covers one topic only. Same host and same family of paths, so it is no more likely to escape the block. |
| S1 itself (local) | 200 | 6 of 6 | for comparison |
Result: **no honest alternative URL carries the same S1 text.** Option A is not available today. (Two web-search hits, an infographic PDF and a "see your visa conditions" page, are different documents; not fetched.)

## 3. How the app words and computes staleness (code review)
- Stale rule (`domain/copilot.js`): a source is stale if no confirmed result in 7 days (`older_than_7_days`). For S1 the confirmation is **2026-12-08 01:56Z**, so it becomes stale at about **2026-12-15 01:56Z**. If the block continues, the agent will then say S1 "was last checked more than 7 days ago".
- That 01:56 time is a **derived** confirmation (`derivedFromChanges`): migrated from a rule-change confirmation of the first impact check, with no content hash stored (`hashShort: null`). It is an honest "last confirmed", but it has no fingerprint.
- Desk: showed "Live check blocked by the site (HTTP 403); showing the last confirmed result from <date>". Good, but it did not say when the latest attempt was, and it did not turn into "needs a new live check" when old.
- Agent / MCP output (`fromSourceState`): for any source with a confirmation it sets `httpStatus: 200` and keeps `label: "OFFICIAL SOURCE – live check"`, while `liveCheckFailed: true` is set separately. A client that reads only `httpStatus` and `label` could think the last live check was a 200. The failure is not hidden (flag and reason are present), but the two fields are misleading next to it. Not changed (touches agent output and tests).
- Student draft (`domain/student-update.js`): "(checked 2026-12-08)" uses the last confirmed date. For a blocked source "last confirmed" is the accurate word. Not changed (student-visible text and golden tests).
- Searched for "confirmed today" or "checked today" in code, agent prompt and manifest: none. The Desk never calls a blocked source confirmed today.
Proposed wording:
- Desk (done, UI only): "The latest live check, on <date>, blocked by the site (HTTP 403). Showing the last confirmed result from <date>." After 7 days: label "Needs a new live check" and the sentence "That result is more than 7 days old: this source needs a new live check."
- Agent staleness text: "was last confirmed more than 7 days ago; the latest live check was blocked" instead of "was last checked more than 7 days ago".
- Agent label when `liveCheckFailed`: "OFFICIAL SOURCE – last confirmed result (latest live check blocked)".
- Student draft: "(last confirmed 2026-12-08)" instead of "(checked 2026-12-08)".
"Stale" should read "needs a new live check" with the date in front of users; keep the word `stale` only in the machine field.

## 4. How S1 was fetched at build time; what can be said honestly
`tools/fetch-pack-evidence.mjs` is local Node dev tooling, not Forge egress. It fetched S1 from this PC at **2026-12-08T01:35:58Z**: HTTP 200, 94,653 chars, parser `p1-text-v2` (the same parser the app uses), sha256 `9d6a8438cd9e…`, stored in `app/packs/evidence/manifest.json`, with a plain dev-tooling User-Agent (`ProofPass-dev-tooling/0.1 (official source evidence capture)`) and a check that stops on any block page. Re-fetching today from the same PC gave the identical hash, and all 6 pack quotes are present, so the page text had not changed in about 17 hours.
Honest statement the product may make, separately from any live check: "Verified from the official page at build time on 2026-12-08 (local capture, content fingerprint 9d6a8438cd9e); the same text was read again on 2026-12-09." It must be labelled as a build-time capture by the team, never as a live check by the app, and never shown as a status. The manifest already holds the date and hash; recording it as a pack field would change pack data and needs your decision.

## 5. Options
| Option | What | Effort | Risk | Honest? |
|---|---|---|---|---|
| A | Switch S1 to another official URL | not possible now (no URL has the same text) | would need new egress, pack and hash changes | n/a |
| B | Wording-only: agent label and stale text, student draft "last confirmed", Desk (done) | 2 to 3 h (Desk 0.5 h done; agent and student text 1 to 1.5 h; update golden tests 0.5 to 1 h) | low; touches strings and tests only | yes |
| C | Leave as is and explain in the judge guide | 0.5 h | judges may read "stale" from Dec 15 as a defect | yes |
**Recommendation: B plus C, about 3 h.** Add a short judge-guide paragraph: S1 is blocked for the app, the Desk shows it calmly, the build-time capture is documented as such. Before 2026-12-15, press "Check sources now" once (allowed outside the 6 h cooldown, one attempt, no retry): if S1 returns 200 it refreshes honestly; if not, nothing is lost. Also read this site's next scheduled log line (about 23:21Z today).

## 6. Changed in this task
- `app/src/frontend/desk.jsx` only: source note and status label wording (see section 3, "done"). No logic, data, pack, hash, quote, scope or module change. Deployed to development; Desk checked in the browser (blocked branch visible; the "more than 7 days" branch cannot show until about 2026-12-15 and was not seen).
- Not changed: agent label, stale text, student draft, pack, evidence, manifest.

## 7. Fresh-install audit: what a judge sees when both sources are blocked (P360-57, 2026-12-10)
Read from the PRODUCTION Desk (2.5.0) on the demo site after the dev uninstall, in the browser (text copied, nothing pressed):
| What a judge sees | Text on the Desk |
|---|---|
| Summary pill | "Sources partly confirmed: 0 of 2 official sources confirmed by the last live check; 2 blocked, so the last confirmed result is shown." |
| S1 row | status "Live check blocked"; "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check."; calm reason "The official site blocks automated checks from this cloud, so ProofPass cannot read it live here. You can check the page by hand with the link below."; link **Open official page** |
| S2 row | "Live check blocked"; "The latest live check, on 2026-12-09 20:47 UTC, was blocked by the site (HTTP 403). There is no confirmed result yet."; same reason and link |
| Rule changes line | "Rule changes from the official page, build-time capture (the live check is blocked): 5 (from 2026-10-02); 0 fully reviewed by counsellors." |
Flows still working on the blocked production install (Part 2B golden path, repeated in part here): 6 cases flagged, "Why flagged" in the case window (expanded official wording shows "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site"), Confirm with receipt and PPW task, student update, Confluence dossier, Rovo answers (six runs, `docs/eval/GOLDEN_P1_P3_RELEASE_2C.md`).
Changed in this task (wording and link only, no retry, no bypass): each blocked source row now has the one-sentence reason and an **Open official page** link; "blocked by the site" became "was blocked by the site". Nothing fetches more often; "Check sources now" was not pressed on production.
**Scheduled run (not yet observed):** `forge logs -e production` shows only one live-check run so far (trigger=manual, 2026-12-09 20:47 UTC, attempted=2 ok=0 failed=2). No scheduled run has fired on the production install yet (the daily trigger had not run by 2026-12-09 21:40 UTC). To record: after the next scheduled run read the Desk status (S1 and S2 "Latest live check" times) and the log line `liveCheck trigger=scheduled`; expected, if the block holds, `ok=0 failed=2`. This section must be completed by that reading (time and result) and is NOT claimed here.

**Scheduled-run reading (P360-58 plan, 2026-12-10):** still to be recorded here once the daily trigger fires on production. Planned in `docs/submission/REMAINING_PLAN.md`. Result and UTC time: **observed 2026-12-11.** `forge logs -e production --since 2d` (read-only) shows two scheduled runs: `liveCheck trigger=scheduled pack=AU-500 attempted=2 ok=0 failed=2` at 2026-12-10T08:47:57Z and again at 2026-12-11T08:47:56Z (the second is after 2026-12-11 02:00 IST = 2026-12-10 20:30 UTC). Both sources blocked, as expected. The production Desk and the Rovo agent (2.8.0 eval, 2026-12-11) report the latest live check as "2026-12-11 08:47 UTC ... blocked by the site (HTTP 403)", which matches the log. S1 and S2 were not confirmed live; no bypass, no retry. (I read the Desk text in Chrome earlier today; the sources table rows themselves were beyond the text I captured, so the per-row times come from the agent sentence and the log, not from the table cells.)
