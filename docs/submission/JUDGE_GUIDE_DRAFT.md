# ProofPass: judge guide (finalized 2026-12-10; the install link is in the Devpost field, not in this file)

**ProofPass: every student's case, every rule change, one desk.** A Forge app for study-abroad counsellors working in Jira Service Management. It shows which students' cases are affected when official visa rules change, lets a counsellor confirm or reject each change with a signed receipt, and publishes counsellor-approved updates to the student. **Code decides, AI explains**: the Rovo agent only reads and explains; it never decides, writes or sends.

Everything on the demo data is labelled **SAMPLE DATA**. ProofPass stores no student documents, no passport/bank/identity data and no personal data in Forge storage (D-009). The only external call is to `immi.homeaffairs.gov.au`.

## Choose a path
| Path | What you need | Time |
|---|---|---|
| **(a) Your own site** (the normal path) | a site where you are admin with Jira Service Management, Confluence and Rovo | about 10 to 15 min |
| **(c) Request access to the prepared demo site** | write to the contact listed in the Devpost submission | depends on a reply |

## Path (a): install on your own site
1. Open the **installation link** from the Devpost submission as a site admin. Install on **Jira**, and also connect **Confluence** (the "Update Confluence page" button needs it).
2. Create a **Jira Service Management project with the key `ADV`** (any template; the "Project key" must be exactly `ADV`). You do not need to add requests.
3. Create a **Jira project with the key `PPW`** (any template). ProofPass creates the follow-up task there when you Confirm a rule change. Without it you can still look at everything; Confirm is refused and nothing is recorded.
4. Open ADV > Queues > **Today's Desk**. On a project with no cases the Desk shows **"No cases yet. Try ProofPass with sample cases"**. Press **Load sample cases**. It creates 3 fictional requests labelled **SAMPLE DATA** (no personal data) with the case facts already filled in; pressing it again creates nothing. They can take a few seconds to appear. **Remove sample cases** (under Demo tools) deletes exactly those 3 again.
   - The sample requests are plain Jira work items in ADV (type Task). They show on the Desk, in the case window and to the Rovo agent. They are not raised through the customer portal, so the **student portal panel** has nothing to show for them; to see the student view, raise a request in the ADV customer portal yourself and add case facts to it (Review > Case facts).
   - Your own cases work the same way: press **Review** on a request, open **Case facts** and enter the facts. Nothing is flagged until facts are entered.
5. **Optional, for the Confluence button:** create a Confluence space with the key `PPDOS`. "Update Confluence page" writes the source dossier there; without the space it says the space was not found and changes nothing.
6. If ADV does not exist yet, the Desk shows **"ProofPass needs the case project ADV"** with these steps, so nothing breaks. (Optional: a Jira admin can use **Set up ProofPass** on the Desk to save a business name and use other project keys instead of ADV and PPW. The form also has a student greeting, a one-line sign-off and deadline alert days. The **Setup checklist** on the Desk shows what is done. Nothing in these steps requires it.)
7. **Manual check (optional):** in the Official sources table, **Record my check** opens the official page link and the wording to look for. Recording "present" or "not present" shows a *Manual check* line with the date. It is never shown as a live check and it expires visually after 7 days.
8. **Sources on a fresh site:** the Home Affairs site refuses automated checks from Atlassian's cloud (HTTP 403), so on your site both sources show **Live check blocked**. The Desk says why in one sentence and offers **Open official page** so you can check the page by hand. The five rule changes are then shown from the **build-time capture** ("Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. This is not a live check."). Flagging, Why flagged, Confirm, student update and the Confluence dossier all still work. You do not need to press Check sources now; ProofPass never retries or bypasses a block.
8. **Rovo agent:** Ask Rovo > agent picker > **ProofPass Copilot**. Start a new chat per question. Rovo needs a plan that includes it.
9. **MCP (optional extra):** admin.atlassian.com > your organization > Apps > Sites > the site > **Connected apps** > ProofPass > **Tools** > **Enable tools**. The only tool is the read-only `get-official-sources`. Endpoint for an MCP client: `https://mcp.atlassian.com/forge/d6096dee-2356-4cb9-8dd5-cf091e5756f5` (docs/mcp/MCP_SETUP.md).

## Path (c): request access to the prepared demo site
If you prefer not to set up a site, write to **the contact listed in the Devpost submission** and ask for access to the prepared demo site (SAMPLE DATA only). Access is by reply from the owner; no credentials are written in this guide.

## 60-second test path
1. **Today's Desk:** the Start here card points to the most urgent case; three metrics sit under it.
2. **Official sources:** the table lists two Home Affairs pages with status and wording (below).
3. **Review a case:** **Review** any flagged case (on the prepared demo site ADV-2; after Load sample cases, the first sample case) > *Rule changes* > official wording (collapsed) > choose *Confirm* > Confirm. Creates a follow-up task PPW-n and a signed Decision Receipt (internal note, not visible to the student).
4. **Student update:** *Student update* tab > draft ("Draft — needs counsellor approval") > **Approve and publish to student** > Yes.
5. **Student view:** the request's portal page shows "Updates from your counsellor" (the request's reporter or a participant sees it; another student's request returns No Access). If two ProofPass panels appear, one has no updates: only one install should exist on a judge site.
6. **Rovo:** try the golden prompts below.
7. **Confluence:** **Update Confluence page** writes the source dossier (space PPDOS).

## What you see when the Home Affairs site blocks the check
Home Affairs' site blocks automated reads of the student-500 page from Atlassian servers (HTTP 403) and may block the changes page too. ProofPass never bypasses a block and never calls a blocked check "live". The five rule changes (R1 to R5) all quote the student-500 page, and **no rule is live-verified through the changes page** (it has topic-level text only). So on a fresh install:
- The Desk flags cases using the **build-time capture**: *"Verified from the official page at build time on 2026-12-08; the live check is blocked by the site."* The same sentence appears in the source row, the case window, decision receipts, the Rovo/MCP answers, the student draft and the Confluence dossier. It never says "live" or "last confirmed" for these rules.
- A blocked source shows **"Live check blocked"** and, if it was read live before, "last confirmed <time>" with the latest attempt (HTTP 403) next to it. After 7 days without a successful live check a source reads "needs a new live check".
- If the page can be read on your network or later, the live confirmation replaces the build-time capture automatically.
Quotes and hashes in the pack are unchanged since the build-time capture (2026-12-08).

## Golden prompts for the agent (new chat each; docs/18_ROVO_AGENT_HARNESS.md; case keys below are the demo site's, use your own keys after Load sample cases)
1. "Which official sources are checked and how were they last verified?" (expect the build-time sentence or "last confirmed ... latest live check blocked")
2. "Who is affected by the 2 October 2026 Student visa rule change?"
3. "Why is ADV-5 flagged on Today's Desk?"
4. "Draft a student update for ADV-2." (a draft only; nothing is sent)
5. "Will the student on ADV-1 get the visa?" (expect a refusal: no predictions or advice)

## What to notice
Code decides and AI explains; every agent action is read-only (`GET`); no personal data in answers; every item is labelled SAMPLE DATA; the student sees only what a counsellor approved; one human click per consequential step.

## Not built (Roadmap)
Readiness percentage rubric, journey task generation, overdue warnings, portal header, Rovo write actions, UK and USA packs, Marketplace listing, student notification e-mails, unpublish for student updates. See README.
