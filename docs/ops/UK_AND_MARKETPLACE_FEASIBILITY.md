# UK pack v2 and Marketplace feasibility (docs only, nothing built) — 2026-12-10

## A. UK pack (Graduate route duration) — feasibility v2
### Sources read (read-only, honest User-Agent, one request per page, no bypass, 2026-12-10)
- https://www.gov.uk/graduate-visa → 200. Exact sentences: "A Graduate visa gives you permission to stay in the UK for at least 18 months after successfully completing an eligible course in the UK."; under "How long you can stay": "2 years if you apply on or before 31 December 2026"; "18 months if you apply on or after 1 January 2027"; "If you have a PhD or other doctoral qualification, it will last for 3 years."
- https://www.gov.uk/student-visa → 200. Under "Staying longer in the UK": a bullet "switch to a Graduate visa" (link to /graduate-visa) and the same two cut-off sentences and the 3-year doctoral sentence.
- Dates: neither page shows an announcement or "last updated" date, and neither says who the change applies to. The cut-off dates themselves are stated on the page. The rule text is **dated but not announced/versioned on the page**. The real change is the app-date cut-off at 2027-01-01.

### Can the engine express it with ZERO changes in `app/src/engine/`? **Yes for the condition, with a caveat on "change detection".**
- Facts are pack-declared (`caseSchema.facts`, types enum | boolean | month; `app/src/engine/case.js`). A fact `graduateApplicationMonth` (type `month`, YYYY-MM, nullable) fits. `conditions.js` supports `lt lte gt gte` on strings, so "apply on or before 31 Dec 2026" = `graduateApplicationMonth lte "2026-12"` and "on or after 1 Jan 2027" = `gte "2027-01"`; null = unknown (three-valued, never guessed). Facts for route/course level: enums `route: [student, graduate, unknown]`, `courseLevel: [bachelor, master, doctorate, other, unknown]`.
- Caveat 1 (what a "change" is): the engine detects a change as *archived wording vs live wording* (ChangeEvent, D-016/D-017). For UK there is **no archived pre-change wording** we can quote (the old wording, "2 years" for everyone, would have to come from a Wayback snapshot of gov.uk, not fetched, UNVERIFIED that one exists). Without it we would show a dated rule as of today, not a detected change. This is the honest limit.
- Caveat 2: it is the **Graduate** route, not the Student route; the counsellor value is real (a student finishing in 2026-12 vs 2027-01 gets 2 years vs 18 months), but it is not "Student visa" content.

### Wiring changes OUTSIDE `app/src/engine/` (found by reading the code)
| Area | File(s) | Change |
|---|---|---|
| Pack registry | `app/src/packs/index.js` (`PACKS`, `DEFAULT_PACK_ID`) | add pack; per-case pack choice (`proofpass.case.pack` exists as envelope key) |
| Single-pack resolvers | `resolvers/desk.js` (`getPack(DEFAULT_PACK_ID)`), `resolvers/portal.js`, `actions/copilot.js` | resolve pack per case; Desk shows both packs |
| Sources and egress | `domain/sources.js` (`SOURCES`, `ALLOWED_HOST` = immi.homeaffairs.gov.au), `resolvers/desk.js` fetch wiring | per-pack sources/hosts; one allowed host per pack |
| Manifest | `manifest.yml` `remotes` + `permissions.external.fetch.backend` | new remote `https://www.gov.uk` |
| Agent | `domain/copilot.js` (`PACK = 'AU-500'`, `PACK_PROJECT_KEY`), agent prompt, 6 action descriptions ("Only AU-500 is supported") | pack-aware outputs and prompt |
| Desk/UI | chips, metric labels, "AU Student visa" text in `desk-model.js`, `desk.jsx` | pack titles |
| Student updates | pack `studentUpdate` templates (validated), `domain/student-update.js` | UK templates + citations from gov.uk only; allowlist `allowedHosts` per pack |
| Dossier | `domain/dossier.js` (`DOSSIER_TITLE` AU) | per-pack page |
| Tools | `tools/build-pack.mjs`, `tools/fetch-pack-evidence.mjs`, seed script | new pack JSON, evidence snapshot with sha256, sample cases |
| Tests | pack tests, golden P14–P16 expectations (AU counts) | UK tests; keep AU goldens |
| Scopes | none expected | — |

### Smallest UK pack (design)
Pack `UK-GRAD` v0.1: source `UKGRAD-S1` = https://www.gov.uk/graduate-visa (and `UKGRAD-S2` student-visa page optional). Rules: `R1-GRAD-DURATION-CUTOFF` "Review Graduate visa duration for an application date" (verified quote: "2 years if you apply on or before 31 December 2026" / "18 months if you apply on or after 1 January 2027"); condition `route eq graduate AND graduateApplicationMonth gte "2027-01"` → "18 months"; `lte "2026-12"` → "2 years"; unknown month → cannot tell yet. One checklist item (Graduate application date confirmed). 4 SAMPLE cases (SAMPLE DATA): a student finishing 2026-11 (apply by Dec), one 2027-02, one with no date (cannot tell), one doctoral.
### What it proves to judges
That a **second jurisdiction** can run through the same matching engine with pack data and explicit conditions. It does **not** prove detection of a *real change* (no archived wording), and it adds a Graduate-route rule to a Student-visa story.
### Install upgrade with a new egress host (Forge docs)
https://developer.atlassian.com/platform/forge/manifest-reference/remotes/ : "Manifest file updates that add new remotes entry … will result in a major version upgrade of your app upon deployment. This ensures that whenever an app starts egressing data to a new back end, admins can review and re-consent first". https://developer.atlassian.com/platform/forge/runtime-egress-permissions/ : "Modifying these entries may result in a major version upgrade … If you've previously shared the app via the developer console, users will need to upgrade the app via the installation link". So **every judge/test install made before the UK deploy would stay on the old major version until its admin re-consents**; the UK pack must therefore be in the **first** production deploy or the link must not be shared before. That is why UK must be built **before** the production deploy, if built at all.
### Estimate and recommendation
Pack + evidence + tests 5–6 h; wiring 8–10 h; manifest/consent/tests 2 h; agent/golden updates 2 h → **17–20 h**, medium-high risk (touches single-pack assumptions everywhere; D-037 regression lesson) and delivers a weaker proof than hoped (no real detected change). **Recommendation: SKIP** (as decided). Cheaper proof: test-only synthetic second pack through `engine/` (3 h, backlog item 7 of GAP_ANALYSIS). Revisit only if all of items 1–5 are done by Dec 14.

## B. Marketplace feasibility
### Is there a prize? Yes. Exact conditions (Rules §4 and §8, read 2026-12-10)
"Best Marketplace published app: All Eligible Submissions that are published to the Marketplace or submitted for listing. Provide either the link to the listing or link to the Marketplace review ticket." $1,500 USD, 6 awards. (Same submission can win "up to one Grand Prize and one Bonus Prize".)
### What listing requires (from https://developer.atlassian.com/platform/marketplace/listing-forge-apps/, "Last updated Aug 26, 2026"; items not on the page are UNVERIFIED)
- "Once your Forge app is submitted, we aim to provide a decision within one week." "Actual times may vary, depending on the volume of apps that have been submitted."
- Sharing must be enabled first: "you'll need to make sure you've enabled sharing for your app"; then "follow the steps to publish the developer space"; approval guidelines at /platform/marketplace/app-approval-guidelines (not read).
- At submission: "we'll ask for additional details about your app's functionality", including "The API scope permissions that your app requires, and why each scope is necessary" and the remote hosts and why.
- Privacy/legal: "It is your legal responsibility to provide accurate privacy and security information about your app"; "If your app stores personal data, it must comply with user privacy requirements"; "To transact with customers in cloud, you'll need End User Terms"; "you'll need a DPA" in some cases.
- Not on the page (UNVERIFIED): vendor/partner account steps and cost, security programme/bug bounty, support requirements, whether Paid-via-Atlassian is required. The nav links "Register as an Atlassian Marketplace Partner".
- Install gating wording on the page: "you won't be able to install the app from the production environment until your Marketplace listing is approved" and "you won't be able to distribute the app via the developer console" after listing. The page's context for these (paid apps?) was not established: UNVERIFIED.
### Can a listed app still be shared with judges by install link?
Forge docs (distribute-your-apps): "Apps that already have a license in the app manifest or have been submitted for listing on Marketplace can't be shared via installation link; in order to share and test these apps, you'll need to copy the app's code, create a new, unlicensed version of the app, and share this version via installation link." So **submitting this app for listing would remove the mandatory install link** (rule: installation link required). It would need a **second app registration** (copy) for the link, doubling the surface and the maintenance, with our MCP/Agents entries split across two apps. Review ticket link would be to the listed copy.
### Effort, elapsed time, risks
Vendor/partner registration and billing identity: owner-only, time and cost UNVERIFIED; listing copy, privacy/terms (End User Terms, DPA question), screenshots, scope/remote justification: 6–10 h; review "aim … within one week" (not guaranteed). Elapsed 7–10 days. Risks: breaks the install-link path for the main app (above), shared-personal-data/legal commitments by a private developer, time taken from items 1–5, D-011 (no vendor account), "One bonus prize can be won" so it competes with Best Agents/MCP for the same single bonus win.
### Recommendation: **SKIP.** If the owner wants it anyway, the latest safe start is **Dec 12** (7 days review + 3 days buffer before Dec 19 freeze), only for a **copy** of the app, never for the app that carries the judge install link.
