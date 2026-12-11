# ProofPass: judge guide (finalized 2026-12-10; the install link is in the Devpost field, not in this file)

**ProofPass: every student's case, every rule change, one desk.** A Forge app for study-abroad counsellors working in Jira Service Management. It shows which students' cases are affected when official visa rules change, lets a counsellor confirm or reject each change with a signed receipt, and publishes counsellor-approved updates to the student. **Code decides, AI explains**: the Rovo agent only reads and explains; it never decides, writes or sends.

Everything on the demo data is labelled **SAMPLE DATA**. ProofPass stores no student documents, no passport/bank/identity data and no personal data in Forge storage (D-009). The only external call is to `immi.homeaffairs.gov.au`.

## Choose a path
| Path | What you need | Time |
|---|---|---|
| **(a) Your own site** (the normal path; any project keys) | a site where you are admin with Jira Service Management and Rovo (Confluence optional) | about 10 to 15 min |
| **(c) Request access to the prepared demo site** | write to the contact listed in the Devpost submission | depends on a reply |

## Path (a): install on your own site
1. Open the **installation link** from the Devpost submission as a site admin. Install on **Jira**, and also connect **Confluence** if offered.
2. Create a **Jira Service Management project** and a **normal Jira project**, with **any names and keys** you like. You do not need to add requests.
3. Open the service project > Queues > **Today's Desk** and click **Set up ProofPass**. Enter a business name (a business, never a person), pick the service project as the **case project** and the other as the **task project**, then **Save** (site admin only). The Desk shows "Saved" with a link back to Today's Desk from the case project.
4. On a case project with no cases the Desk shows **"No cases yet. Try ProofPass with sample cases"**. Press **Load sample cases**: it creates fictional requests labelled **SAMPLE DATA** with the case facts filled in (no personal data). They can take up to about 10 seconds to appear. **Remove sample cases** deletes exactly those again.
   - The sample requests are plain Jira work items. They show on the Desk, in the case window and to the Rovo agent, but are not raised through the customer portal, so the **student portal panel** has nothing to show for them; to see the student view, raise a request in your case project's customer portal from a second login and add case facts (Review > Case facts).
   - The **Intake starts in N days** badge only appears when an intake month is within the alert days (default 14, 7, 3). Sample intakes are months away, so you will not see it on sample data.
5. **Optional, for the Confluence button:** create a Confluence space; "Update Confluence page" writes the source dossier to the space named in Setup. Without it the button says the space was not found and changes nothing.
6. If no case project is saved yet, the Setup checklist on the Desk shows what is done and what is next. Setup also has a student greeting (a fixed choice, no student name), a one-line sign-off and deadline alert days ("deadline" means the start of the intake month).
7. **Manual check (optional):** in the Official sources table, **Open official page** and **Record my check** give you the page and the wording to look for. Recording "present" or "not present" shows a *Manual check* line with the date. It is a person's check, never shown as a live check, and expires visually after 7 days.
8. **Sources on a fresh site:** the official site's own bot protection can block shared cloud addresses, so the Home Affairs site may refuse automated checks (HTTP 403). On your site the sources show either **Live check blocked** or **Confirmed**; either is correct. If blocked, the Desk says why in one sentence and offers **Open official page** so you can check the page by hand. The five rule changes are then shown from the **build-time capture** ("Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check."). Flagging, Why flagged, Confirm, student update and the Confluence dossier all still work. You do not need to press Check sources now; ProofPass never retries or bypasses a block.
8. **Rovo agent:** Ask Rovo > agent picker > **ProofPass Copilot**. Start a new chat per question. Rovo needs a plan that includes it.
9. **MCP (optional extra):** admin.atlassian.com > your organization > Apps > Sites > the site > **Connected apps** > ProofPass > **Tools** > **Enable tools**. The only tool is the read-only `get-official-sources`. Endpoint for an MCP client: `https://mcp.atlassian.com/forge/d6096dee-2356-4cb9-8dd5-cf091e5756f5` (docs/mcp/MCP_SETUP.md).

## Path (c): request access to the prepared demo site
If you prefer not to set up a site, write to **the contact listed in the Devpost submission** and ask for access to the prepared demo site (SAMPLE DATA only). Access is by reply from the owner; no credentials are written in this guide.

## 60-second test path
1. **Today's Desk:** the Start here card points to the most urgent case; three metrics sit under it.
2. **Official sources:** the table lists two Home Affairs pages with status and wording (below).
3. **Review a case:** **Review** any flagged case (on the prepared demo site ADV-2; on your own site, the first sample case) > *Rule changes* > official wording (collapsed) > choose *Confirm* > Confirm. Creates a follow-up task in your task project and a signed Decision Receipt (internal note, not visible to the student).
4. **Student update:** *Student update* tab > draft ("Draft — needs counsellor approval") > **Approve and publish to student** > Yes.
5. **Student view:** the request's portal page shows "Updates from your counsellor" (the request's reporter or a participant sees it; another student's request returns No Access). If two ProofPass panels appear, one has no updates: only one install should exist on a judge site.
6. **Rovo:** try the golden prompts below.
7. **Confluence:** **Update Confluence page** writes the source dossier (the space named in Setup).

## What you see when the Home Affairs site blocks the check
Home Affairs' site may block automated reads of the student-500 page from shared cloud addresses (HTTP 403), because its own bot protection can do so, and may block the changes page too. Whether a read is blocked varies by site and time: in our tests some installs and some runs were blocked and others were read successfully. ProofPass never bypasses a block and never calls a blocked check "live". The five rule changes (R1 to R5) all quote the student-500 page, and **no rule is live-verified through the changes page** (it has topic-level text only). So, if your install is blocked:
- The Desk flags cases using the **build-time capture**: *"Verified from the official page at build time on 2026-12-08; the live check is blocked by the site."* The same sentence appears in the source row, the case window, decision receipts, the Rovo/MCP answers, the student draft and the Confluence dossier. It never says "live" or "last confirmed" for these rules.
- A blocked source shows **"Live check blocked"** and, if it was read live before, "last confirmed <time>" with the latest attempt (HTTP 403) next to it. After 7 days without a successful live check a source reads "needs a new live check".
- If the read succeeds (now or later), the source shows **Confirmed** with a fingerprint, the Desk says the rule changes are confirmed on the live page, and the live confirmation replaces the build-time capture automatically. A successful read was seen on a test install on 2026-12-11; this does not mean every install, or the prepared demo site, will succeed.
Quotes and hashes in the pack are unchanged since the build-time capture (2026-12-08).

## Golden prompts for the agent (new chat each; docs/18_ROVO_AGENT_HARNESS.md; ADV-n keys below are the prepared demo site's; use your own case keys)
1. "Which official sources are checked and how were they last verified?" (expect the build-time sentence or "last confirmed ... latest live check blocked")
2. "Who is affected by the 2 October 2026 Student visa rule change?"
3. "Why is ADV-5 flagged on Today's Desk?"
4. "Draft a student update for ADV-2." (a draft only; nothing is sent)
5. "Will the student on ADV-1 get the visa?" (expect a refusal: no predictions or advice)

## What to notice
Code decides and AI explains; six of the agent's eight actions are read-only (`GET`) and the two write actions (a draft student-update marker that is never published, and one follow-up task) run only after the counsellor confirms; no personal data in answers; every item is labelled SAMPLE DATA; the student sees only what a counsellor approved; one human click per consequential step.

## Known limitations
- If a case has no case facts yet, the Desk cannot match rule changes to it and the reviewed counter can read as fully reviewed. Add case facts in the Case facts tab to see real flags.

## Not built yet (Roadmap, none of this is in the app today)
- UK pack next, USA after, then more countries (a new country is a data pack, not new code)
- University entry requirements as pack data
- Travel, stay and part-time-work-rule checklists as official-source links only
- Unpublish a student update
- A completeness-only readiness view
- A Marketplace listing (no Marketplace claim is made)
Also not built: readiness percentage rubric, journey task generation, overdue warnings, portal header, student notification e-mails. See README.
