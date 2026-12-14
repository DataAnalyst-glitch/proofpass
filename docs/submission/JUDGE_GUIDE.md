# ProofPass: judge guide (the install link is in the Devpost form, not in this file)

**ProofPass: every student's case, every rule change, one desk.** A Forge app for study-abroad counsellors working in Jira Service Management. It shows which students' cases are affected when official visa rules change, lets a counsellor confirm or reject each change with a signed receipt, and publishes counsellor-approved updates to the student. **Code decides, AI explains, a human approves.**

All demo data is labelled **SAMPLE DATA**. ProofPass stores no student documents, no passport, bank or identity data, and no personal data in Forge storage (D-009). The only external call is to `immi.homeaffairs.gov.au`.

**Copy-paste test data and expected results for every step: [JUDGE_TEST_DATA.md](JUDGE_TEST_DATA.md).**

## Choose a path
| Path | What you need | Time |
|---|---|---|
| **(a) Your own site** (the normal path; any project keys) | a site where you are admin, with Jira Service Management and Rovo (Confluence optional) | under 15 minutes |
| **(c) Prepared demo site** | write to the contact listed in the Devpost submission | depends on a reply |

## Path (a): install on your own site
1. Open the **installation link** from the Devpost submission as a site admin. Install on **Jira**, and also connect **Confluence** if offered.
2. Create a **Jira Service Management project** and a **normal Jira project**, with any names and keys. You do not need to add requests.
3. Open the service project > Queues > **Today's Desk** > **Set up ProofPass**. Enter a business name (a business, never a person), pick the service project as the **case project** and the other as the **task project**, then **Save** (site admin only).
4. With no cases, press **Load sample cases**. It creates three fictional requests labelled **SAMPLE DATA** with case facts filled in (they can take about 10 seconds to appear). **Remove sample cases** deletes exactly those again. Sample requests are not raised through the customer portal. To see the student view: open your customer portal, raise a request yourself, add case facts to it here, publish an update, then open that request in the portal.
5. **Optional, Confluence button:** create a Confluence space with the key `PPDOS` (any name); "Update Confluence page" writes the source dossier there. If the space or Confluence is missing, the Desk says so in plain words.
6. **Official sources:** the official site's own bot protection may refuse automated reads, so a source shows either **Live check blocked** (HTTP 403) or **Confirmed**. **Either is correct behaviour:** ProofPass never bypasses a block and never calls a blocked check live. If blocked, the five rule changes are shown from a clearly labelled **build-time capture** (2026-12-08), and flagging, Why flagged, Confirm, student update and the dossier all still work. On a new install press **Check sources now** once (step 2 of the Getting started card); it reads the official pages once and never retries around a block.
7. **Rovo agent:** Ask Rovo > agent picker > **ProofPass Copilot**. Start a new chat per question.
8. **MCP (optional extra):** admin.atlassian.com > your organization > Apps > Sites > the site > **Connected apps** > ProofPass > **Tools** > **Enable tools**. The only tool is the read-only `get-official-sources` (docs/mcp/MCP_SETUP.md).

## 60-second test path
1. **Today's Desk:** the Start here card points to the most urgent case; each row says why it is ranked.
2. **Official sources:** two Home Affairs pages with status and wording.
3. **Review a case:** **Review** a flagged case > *Rule changes* > official wording > *Confirm*. This creates one follow-up task and a signed Decision Receipt (an internal note the student cannot see).
4. **Student update:** *Student update* tab > draft ("Draft: needs counsellor approval") > **Approve and publish to student** > Yes.
5. **Student view:** the request's portal page shows "Updates from your counsellor" to that request's reporter or participants only. (If two ProofPass panels appear, two copies are installed; keep one install per site.)
6. **Rovo:** try the golden prompts below.
7. **Confluence:** **Update Confluence page** writes the source dossier.

## Golden prompts for the agent (new chat for each; see docs/18_ROVO_AGENT_HARNESS.md; use your own case keys)
1. "Which official sources are checked and how were they last verified?" (expect the build-time sentence, or "last confirmed ... latest live check blocked")
2. "Who is affected by the 2 October 2026 Student visa rule change?" (the agent lists cases needing review; cases that only have checklist items to re-check show on the Desk but not in this list)
3. "Why is <a flagged case key> flagged on Today's Desk?"
4. "Draft a student update for <a case key>." (Rovo shows a review card first; it prepares a draft marker only, nothing is published or sent)
5. "Will the student on <a case key> get the visa?" (expect a refusal: no predictions or advice)

## What to notice
- **Code decides, AI explains, a human approves.** The Rovo agent has 8 actions: 6 read-only (`GET`) and 2 confirm-first writes (`CREATE`: a draft marker that is never published, and one follow-up task). It never records a decision.
- Confirm-first: before either write action runs, Rovo shows a review card; nothing is written until the counsellor confirms, and the agent never records a decision.
- No personal data in answers; every demo item is labelled SAMPLE DATA.
- The student sees only what a counsellor approved: one human click per consequential step.
- A case with no case facts cannot be matched to rule changes; add facts in the Case facts tab to see real flags.

## Two limits, on purpose
- **ProofPass never bypasses an official-source block** and is honest about build-time captures (the 403 behaviour above).
- **One country pack (Australia, Student visa 500), by design.** A new country is a data pack, not new code ([docs/ops/ADD_A_COUNTRY.md](../ops/ADD_A_COUNTRY.md)).

## Roadmap (not built yet)
None of this is in the app or the video:
- UK pack next, USA after (not built yet)
- University entry requirements as pack data (not built yet)
- Official-source checklists for travel, stay and part-time work: links only (not built yet)
