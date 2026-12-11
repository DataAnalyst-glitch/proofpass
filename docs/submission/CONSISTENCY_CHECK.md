# Submission consistency check (2026-12-10)

Source of truth: `app/manifest.yml`, `app/packs/au-500.json`, `npm test` (319 pass, 0 fail, run 2026-12-10), `forge install list`.

| Fact | Truth | Judge guide | Devpost draft | Video script | RULES_AUDIT | Result |
|---|---|---|---|---|---|---|
| Rule changes in the pack | 5 (`rules` array) | "five rule changes" | "five rule changes" | "five rule changes" | n/a | consistent |
| Rovo actions | 6, all `GET` | n/a | "six reusable GET actions" | not stated | "6 reusable" | consistent |
| MCP tools | 1 (`get-official-sources`) | "only tool" | "one read-only tool" | "One read-only tool" | "1 tool" | consistent |
| Scopes | 7: read:jira-work, write:jira-work, read:servicedesk-request, storage:app, read:space:confluence, read:page:confluence, write:page:confluence | not listed | not listed | not listed | not listed | not stated in submission text (README lists them); no conflict |
| Egress host | `immi.homeaffairs.gov.au` (one remote, fetch) | named | named | not stated | "immi.homeaffairs.gov.au only" | consistent |
| Tests | 319 pass | n/a | "319" (was 302, fixed) | n/a | n/a | fixed |
| Installs | demo site: production only; pvenkat: development v5 | path (a) says one install should exist | n/a | n/a | n/a | consistent |
| S1 wording | "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check." | same sentence | same sentence | spoken in shot 8 and 10 | n/a | consistent |
| S2 wording | "not confirmed yet" (no capture, latest check blocked) | "may be blocked too" | via Copilot paragraph | "not confirmed yet" | n/a | consistent |
| Bonus prize | Best Agents; MCP extra | n/a | yes | n/a | updated 2026-12-10 | consistent |
| Submit date | 2026-12-14; deadline 2026-12-22 12:00 PT | n/a | n/a | n/a | updated | consistent |

## Wording fixes made in this pass
- Devpost draft: "302 automated tests" became "319".
- RULES_AUDIT B7 and the closing note: removed "production MCP proof pending" (it passed 2026-12-10).
- SUBMISSION_CHECKLIST: technology explanation row marked drafted.
- VIDEO_SHOTS: marked superseded by `VIDEO_SCRIPT_FINAL.md` (its older rows use outdated source wording).
- Case-window label: the UI heading is "Why this case is flagged"; owner check, pvenkat test and video script now use it.

## Words searched in submission docs
"six": only "six reusable GET actions", "six cases needing review" and the video note "do not say six rule changes" (all correct). "CRM", "student profile": none in product text. "Teamwork Graph": only in rule quotes and "not pursued" lines of older internal files (RULES_VERIFIED, RULES_AUDIT A1, SUBMISSION_CHECKLIST, BONUS_PRIZE_OPTIONS, SUBMISSION_FORM_FIELDS); none of the seven files reviewed by QA contains it. "live": used for a source only as "not a live check", "the live check is blocked", "Live check blocked", or as the old VIDEO_SHOTS "working live" (meaning running; superseded).

## Owner decisions needed
1. ~~CONTACT_EMAIL~~ done 2026-12-10 (filled in).
2. ~~Shot 9~~ decided: admin Tools page only.
3. ~~pvenkat~~ done: development uninstalled, pvenkat is clean.
4. **AI tools paragraph:** keep the sentence "I ran the owner check…" only if true after Dec 11.
5. ~~Repository link~~ decided: no public repo.
6. **India eligibility** (UNVERIFIED legal point in RULES_VERIFIED).
7. **Terms of Service:** left "Not provided" (not required for Sharing).
8. **Thumbnail** (3:2, no logos, no real names or emails).

## QA pass (qa-verifier, 2026-12-10)
Fixed: publish button and confirmation labels, publish notice text, tab names (Decisions, Checklist), "Check again", decision button names, removed the "press Load sample cases again" step (the button is hidden once cases exist; idempotency is covered by unit tests), removed the invented "needs review" flag text, preview wording in the video. Not verified by QA: runtime strings from Rovo, MCP and the portal, and the exact seeded numbers; the owner check on Dec 11 covers them. Shots 2 and 3 use the seeded demo site (ADV-5); no judge-facing text promises ADV-5.

## Update after D-049 / D-050 (2026-12-11)
- ADV / PPW are now **defaults**, not requirements: a Jira admin can save other project keys in ProofPass Setup. The judge guide and testing box still describe the ADV / PPW path, which keeps working with no setup.
- New user-visible features to keep consistent with the video and Devpost text: Setup screen and checklist (admin), consultancy name on the Desk header and in student updates ("From <name>."), "Record my check" (manual check, separate from live checks, 7 days), richer empty state in the student panel.
- Unchanged and still true: FIVE rule changes, 6 GET Rovo actions, 1 read-only MCP tool, 7 scopes, one egress host. No "student profile", "CRM" or "Teamwork Graph" wording was added.
- **Not yet verified on production** until the smoke check in docs/ux/SMOKE_2026-12-11.md is recorded. The video script was not changed.

## Update after D-052 / Setup v2 (2026-12-11)
- New admin settings: student greeting (fixed choice), sign-off, deadline alert days. Still true: FIVE rule changes, 6 GET Rovo actions, 1 read-only MCP tool, 7 scopes, one egress host; no "student profile", "CRM" or "Teamwork Graph" wording.
- The greeting cannot use the student's name (ProofPass holds none). Do not claim personalised greetings in the video or Devpost text.
- "Deadline" means the intake month only. Do not call it a visa or application deadline.
- The custom document checklist was NOT built; do not claim it.
- The deployed version is only valid after the 2.8.0 smoke (docs/ux/SMOKE_2_8_0.md).

## Update for the docs freeze (2026-12-11, production 2.8.0, commit dd897f7)
- Testing box, judge guide, owner check, pvenkat test and video script were rewritten for the real judge path: any project keys, Set up ProofPass, Load sample cases, Open official page, Record my check. No ADV/PPW instruction remains in the testing box; ADV-n appears in the judge guide and video only as the prepared demo site's own cases.
- Testing box: 2,745 characters, no links, contact email kept.
- Still true: FIVE rule changes, 6 GET Rovo actions, 1 read-only MCP tool, 7 scopes, one egress host. 2.8.0: 355 tests (the older "319" in the Devpost draft is stale; see risky sentences list).
- Do not claim: personalised greetings, a document checklist, a "visa deadline", "student profile", "CRM", "Teamwork Graph". Words checked in the docs above: none appear as claims.
- Observed in the 2.8.0 production smoke: 10 sample cases, ADV-5 first (4 unreviewed rule changes, 2 items to check again, intake 2027-07), 6 needing review, 0 of 5 reviewed, no decisions yet. NOT observed this release: Setup save, Saved notice, Record my check, student panel, badge, Confirm and publish.
- Scheduled run observed: liveCheck trigger=scheduled on 2026-12-10 and 2026-12-11 (08:47 UTC), ok=0 failed=2.

## Pass 2026-12-11 (P360-62): sources wording after the 12-11 12:31 UTC manual success
Checked by grep over README, docs/OWNER_CHECK_QUICK.md and docs/submission/*.
| Check | Result |
|---|---|
| No doc says the site "always"/"refuses"/"blocks" without may/can/sometimes (judge-facing files) | PASS. Remaining hits are the heading "What you see when the Home Affairs site blocks the check" (judge guide) and the allowed "sometimes refuses". Internal history files under docs/ops, docs/phase*, docs/eval and docs/12 keep their dated wording on purpose. |
| "five rule changes" used, never "six rule changes" | PASS (only the video note "Do not say six rule changes") |
| No ADV/PPW in judge-facing install text (testing box, Devpost fields) | PASS (Devpost step now says any keys, for example ADVX and WORKX). ADV-n keys remain only where labelled as the prepared demo site's (judge guide golden prompts, video, owner check). |
| "live" used only when the Desk shows it | PASS: video script rule updated; the testing box, judge guide and Devpost draft use "live" only for "not a live check", "live check blocked" or "confirmed on the live page" |
| No text says the 403 is gone, or that production succeeded | PASS |
| Testing box under 4,000 characters | PASS (2,905) |
Facts to keep consistent: 12-11 12:31 UTC manual check ok=2 on a test install (log has no site id); production scheduled checks failed on 12-10 and 12-11 08:47 UTC.
