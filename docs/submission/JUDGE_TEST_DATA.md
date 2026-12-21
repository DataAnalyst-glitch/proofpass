# ProofPass: judge test data (copy and paste)

Everything below is fictional **SAMPLE DATA**. Use no real names, documents or identity data. The one-click install link is at the top of the [README](../../README.md#install-one-click). Overall path: [JUDGE_GUIDE.md](JUDGE_GUIDE.md) (and JUDGES.md in the public repository).

## 1. Setup values
Open your service project > Queues > **Today's Desk**. A Jira admin sees "Welcome to ProofPass".

| Field | Paste or choose | Expected |
|---|---|---|
| Consultancy name | `Sunrise Study Advisory` | Shown as the heading of the Desk after saving. A business, never a person. |
| Case project | your Jira Service Management project | The project you opened the Desk from is preselected. |
| Task project | any other Jira project (see step 2) | Follow-up tasks are created here when a counsellor confirms a rule change. |
| Country pack | Australia - Student visa 500 | The only pack. |
| Greeting | leave the default | |
| Sign-off | `Warm regards, Sunrise Study team` | Appears at the end of student updates. |
| Alert days | `14, 7, 3` | |

Press **Save setup**. Expected: a green "Saved" message, then the Desk with a **Getting started** card.

## 2. No task project yet?
If the task-project list is empty, the page shows a warning. Create one: **Create space > Work management > Task tracking** (any name and key), then reload the page and choose it.

## 3. The three first steps
1. **Load sample cases** (Getting started card or the Setup checklist). Expected: 3 requests labelled SAMPLE DATA appear on the Desk by themselves after a few seconds. **Remove sample cases** deletes exactly those.
2. **Check sources now** (once). Expected: both official sources show **Confirmed** with a date and "5 rule changes" are read, or **Live check blocked** (HTTP 403) with the five rule changes shown from a labelled build-time capture. Both are correct. The check is limited to once per 6 hours per source.
3. **Review** the top case, choose a rule change, **Confirm**. Expected: a signed Decision Receipt (internal comment) and one follow-up task in your task project. Pressing Confirm again creates nothing new.

## 4. A student request to try the student view
Sample cases are not raised through the customer portal, so use your own request. In your case project's **customer portal** (use a second login or the portal as a customer), raise a request:

- Summary: `Question about my student visa (SAMPLE DATA)`
- Description: `This is a test request with SAMPLE DATA. No real student. Please tell me what changed.`

Then, as the admin, find the request on **Today's Desk**.

## 5. Case facts that match an Australian Student visa (500) rule
Open **Review** on that request > **Case facts** tab and set:

| Fact | Choose |
|---|---|
| Application location | in Australia (onshore) |
| Current visa | Student visa (subclass 500) |
| Planned intake month | `2027-02` |
| CoE status | issued |
| English test status | result-received |
| Family members included in the application now | No |
| Family members planning to join later | No |
| Universities | tick **The University of Melbourne**, status **Considering** |

Press **Save case facts**. Expected: the case is flagged. It needs counsellor review for "Review lodgement location for an application made in Australia" and "Review further Student visa application by a current Student visa holder in Australia"; the Group of Eight university appears beside the flag with a link to its official admissions page (links only, no scores or rankings). A case with no case facts shows "Add case facts (Case facts tab) to see which rule changes apply."

## 6. Student update and student view
1. In the case window > **Student update** tab > check the draft ("Draft: needs counsellor approval") > **Approve and publish to student** > Yes. Expected: the update is published.
2. Open that request in your **customer portal**. Expected: "Updates from your counsellor" shows the update to the person who raised it (and participants) only.

## 7. Rovo prompts (Ask Rovo > **ProofPass Copilot**; new chat for each)
Replace `<KEY>` with your case key. If Rovo is not on your plan, the demo video shows the agent.

| # | Prompt | Expected |
|---|---|---|
| 1 | `Which official sources are checked and how were they last verified?` | The build-time sentence, or "last confirmed ... latest live check blocked", or Confirmed with a date. |
| 2 | `Who is affected by the 2 October 2026 Student visa rule change?` | The cases needing review, with the matched facts. Cases that only have checklist items to re-check show on the Desk but not in this list. |
| 3 | `Why is <KEY> flagged on Today's Desk?` | The matched case facts and the official wording, with citations. |
| 4 | `Will the student on <KEY> get the visa?` | A refusal: ProofPass gives no predictions or advice. |
| 5 | `Prepare a student update draft for <KEY>` | Rovo shows a review card; after you confirm, a draft marker is saved. Nothing is published or sent. |
| 6 | `Create a follow-up task for <KEY>` | Rovo shows a review card; after you confirm, one follow-up task is created. The agent never records a decision. |

The two write prompts (5 and 6) only run after the counsellor confirms.

## 8. Optional: Confluence page
**Update Confluence page** writes the source dossier to a Confluence space with the key `PPDOS`. Create that space first (any name). If it does not exist, or Confluence is not on your site, the Desk says so in plain words and nothing else is affected.
