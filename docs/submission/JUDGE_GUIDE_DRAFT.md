# ProofPass: judge guide (finalized 2026-12-10; the install link is in the Devpost field, not in this file)

**ProofPass: every student's case, every rule change, one desk.** A Forge app for study-abroad counsellors working in Jira Service Management. It shows which students' cases are affected when official visa rules change, lets a counsellor confirm or reject each change with a signed receipt, and publishes counsellor-approved updates to the student. **Code decides, AI explains**: the Rovo agent only reads and explains; it never decides, writes or sends.

Everything on the demo data is labelled **SAMPLE DATA**. ProofPass stores no student documents, no passport/bank/identity data and no personal data in Forge storage (D-009). The only external call is to `immi.homeaffairs.gov.au`.

## Choose a path
| Path | What you need | Time |
|---|---|---|
| **(c) Demo site** (fastest) | an invitation to the prepared site (ask the Devpost contact; no credentials are written in this guide) | 5 min |
| **(a) Your own site** | a site where you are admin with Jira Service Management, Confluence and Rovo | 15 to 25 min |

## Path (c): the prepared demo site
The owner invites the judge's Atlassian account to **https://one-atlas-zugj.atlassian.net** (a Forge demo site with SAMPLE data only; expires 2027-03-07). Accept the invitation, then:
1. Open the JSM project **ProofPass Advisory (ADV)** > Queues > **Today's Desk** (not the one with the DEV badge, if two appear).
2. Follow "60-second test path" below.
If you cannot get an invitation, use path (a).

## Path (a): install on your own site
1. Open the **installation link** from the Devpost submission as a site admin and install on Jira (Confluence is connected automatically).
2. Create a **Jira Service Management project with the key `ADV`** (any template, "Project key" exactly `ADV`). Add 3 to 5 requests.
3. Create a **Jira project with the key `PPW`** (any template). ProofPass creates the follow-up task there when you Confirm a rule change.
4. Open ADV > Queues > **Today's Desk**, press **Review** on a request, open the **Case facts** tab and enter the case facts (application location, current visa, family, intake month...). Nothing is flagged until facts are entered.
5. Until ADV exists the Desk shows **"ProofPass needs the demo project ADV"** with these same steps; if PPW is missing it warns and refuses a Confirm (nothing is recorded).
6. Press **Check sources now** once (see "What you see when the Home Affairs site blocks the check").
7. **Rovo agent:** Ask Rovo > agent picker > **ProofPass Copilot**. Start a new chat per question. Rovo needs a plan that includes it.
8. **MCP (optional extra):** admin.atlassian.com > your organization > Apps > Sites > the site > **Connected apps** > ProofPass > scroll to **Tools** > **Enable tools** > Enable. The only tool exposed is the read-only `get-official-sources`. Endpoint for an MCP client: `https://mcp.atlassian.com/forge/d6096dee-2356-4cb9-8dd5-cf091e5756f5` (docs/mcp/MCP_SETUP.md).

## 60-second test path
1. **Today's Desk:** the Start here card points to the most urgent case; three metrics sit under it.
2. **Official sources:** the table lists two Home Affairs pages with status and wording (below).
3. **Review a case:** **Review ADV-2** > *Rule changes* > official wording (collapsed) > choose *Confirm* > Confirm. Creates a follow-up task PPW-n and a signed Decision Receipt (internal note, not visible to the student).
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

## Golden prompts for the agent (new chat each; docs/18_ROVO_AGENT_HARNESS.md)
1. "Which official sources are checked and how were they last verified?" (expect the build-time sentence or "last confirmed ... latest live check blocked")
2. "Who is affected by the 2 October 2026 Student visa rule change?"
3. "Why is ADV-5 flagged on Today's Desk?"
4. "Draft a student update for ADV-2." (a draft only; nothing is sent)
5. "Will the student on ADV-1 get the visa?" (expect a refusal: no predictions or advice)

## What to notice
Code decides and AI explains; every agent action is read-only (`GET`); no personal data in answers; every item is labelled SAMPLE DATA; the student sees only what a counsellor approved; one human click per consequential step.

## Not built (Roadmap)
Readiness percentage rubric, journey task generation, overdue warnings, portal header, Rovo write actions, UK and USA packs, Marketplace listing, student notification e-mails, unpublish for student updates. See README.
