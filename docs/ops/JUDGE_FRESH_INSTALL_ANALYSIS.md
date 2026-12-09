# Judge fresh-install path: analysis only (nothing built), 2026-12-10

Problem: a judge installs ProofPass on their own site. ProofPass needs a JSM project **ADV** with requests and case facts, and a Jira project **PPW**. Without them the first-run message appears (built in Part 1).

## (a) Instructions only (no code)
Judge steps: create a JSM project with key ADV (any template, about 2 min), a Jira project with key PPW (about 1 min), create 3 to 5 requests in ADV, open each request, then **Case facts** tab to enter application location and the other facts (about 1 min per case), then open Today's Desk.
- Time for the judge: **about 15 to 25 minutes**, error-prone (key must be exactly ADV; facts must be entered to flag anything).
- Cost to us: **0.5 h** (judge guide text exists; add screenshots).
- Many judges will not do this. Risk: judges test the install, see an empty Desk, and score the app on that.

## (b) Admin button "Create sample cases" in the first-run message, existing scopes only
What the app has: `write:jira-work` (create issues/comments/links), `read:jira-work`, `read:servicedesk-request`, storage, Confluence page scopes.
- **Creating the projects ADV and PPW: not possible.** `POST /rest/api/3/project` needs `manage:jira-project` (not in the app). The judge still creates both projects by hand (about 3 min).
- **Creating requests in ADV: partly possible.** `POST /rest/api/3/issue` with `write:jira-work` can create an issue in a JSM project. Putting it on a **request type** is done through the "Request Type" custom field of the issue; whether the value format is accepted for a service project on this API was **not verified here and must be tested before promising it** (the demo seed script uses the service desk API with a token, which the app's scopes do not cover: `write:servicedesk-request` is not allowed and must not be added). Without a request type the issue exists in the queue but does not appear as a customer-portal request, so the **student view panel would not work** for those sample issues; the counsellor Desk would.
- **Issue properties** (`proofpass.case`, the case facts): possible with `write:jira-work` (proven in Part 2A: Beta scope is not needed). So facts can be written for the created issues.
- **Reporter / participants for the student portal:** a created issue is reported by the admin who pressed the button, so a "student" test needs a second customer account. Not automatable.
- What the judge must still do by hand: create ADV and PPW (3 min), have a JSM project with at least one request type, enable the admin button, and (for the student portal view) use a customer account.
- Estimate to build and test (button, idempotent create, tests, UI, failure handling): **8 to 10 h**, plus risk that request-type assignment is not possible with these scopes. This adds a write path (more review); D-009 holds (no personal data; SAMPLE DATA label).

## (c) Judge access to the demo site (existing, prepared)
Invite judges' Atlassian accounts to https://one-atlas-zugj.atlassian.net with the ADV data already seeded and the **development** install (no install needed). The rules (checked 2026-12-10) require an install link; they do not require credentials, but a prepared site is allowed and is the strongest first impression.
- Cost: **1 to 2 h** (invite process, a read-only product access check, a short "how to log in" note); owner-only (needs the site admin).
- Risks: site expires 2027-03-07; the development deployment must be redeployed within 90 days of the last deploy (enforced from 2027-02-01); judging runs Jan 5 to Feb 3, so redeploy in January; a judge could change demo data (a reset exists: `seed-demo.mjs --reset-review --apply`, "Reset demo metrics").
- Not verified: whether invited judges receive Jira/JSM/Confluence licences on a demo site without extra cost.

## Recommendation
- **SKIP (b)** for now (8 to 10 h, unverified request-type API, still leaves two manual projects). 
- **DO (a) well** (0.5 to 1 h) **and (c)** (1 to 2 h): the install link satisfies the rule; the judge guide offers the 15-minute own-site path; the demo-site invitation gives the instant path.
- Revisit (b) only if the owner has 10 spare hours before Dec 19 after the video and the production steps.
