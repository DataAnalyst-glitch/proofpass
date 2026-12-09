# Codegeist 2026 rules — verified quotes (2026-12-10)

**Sources read (Claude in Chrome, logged-in browser, read only):**
- https://codegeist2026.devpost.com/rules (full text read, 2026-12-10)
- https://codegeist2026.devpost.com/ (Requirements / What to submit, read 2026-12-10)
- https://devpost.com/submit-to/31572-codegeist-2026-build-with-context-ship-with-confidence/manage/submissions (read)

**NOT READ: the submission form fields.** The only way to the form is the button **"Create project"** ("Start a Project to begin your submission"), which creates a saved project. That is outside the rule "do not save anything / publish a draft", so it was not clicked. Every form field below is **UNVERIFIED**. See "What the owner must screenshot or paste" at the end.

Quotes are exact. "Rules" = the Official Rules page.

## Dates (Rules §1)
- "Submission Period: Tuesday, October 27, 2026 (9:00 am Pacific Time) – Tuesday, December 22, 2026 (12:00 pm Pacific Time)". The hackathon page shows the deadline as "23 Dec 2026 @ 1:30am GMT+5:30" and "13 more days to deadline" on 2026-12-10.
- "Judging Period: Tuesday, January 5, 2027 (1:00 pm Pacific Time) – Wednesday, February 3, 2027 (5:00 pm Pacific Time)"
- "Winners Announced: On or around Monday, February 15, 2027 (9:00 am Pacific Time)."
- Consequence (our reading, not a rule): judges test from 2027-01-05 to 2027-02-03. Forge docs say development and staging deployments get a time limit from 2027-02-01 (https://developer.atlassian.com/platform/forge/staging-and-production-apps/), and our demo site expires 2027-03-07. A production deployment is needed for the judging window.

## Eligibility (Rules §3)
- "The Hackathon IS open to: Individuals who are at least the age of majority where they reside as of the time of entry … Teams of Eligible Individuals … Organizations …"
- "The Hackathon IS NOT open to: Individuals who are residents of, or Organizations domiciled in, a country, state, province or territory where the laws of the United States or local law prohibits participating or receiving a prize in the Hackathon (including, but not limited to, Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan, Myanmar and any other country designated by the United States Treasury's Office of Foreign Assets Control)"
- **India:** India is **not named** in the exclusion list. The list says "including, but not limited to" and "any other country designated by … OFAC", so the rule does not say India is allowed in so many words. The owner should confirm that India is not prohibited by US or local law for prizes (UNVERIFIED legal point; no quote says India is excluded).
- Also excluded: employees/family of Sponsor (Atlassian) and Administrator (Devpost), judges and their employers.
- Winners: "THE AWARD OF A PRIZE … IS SUBJECT TO VERIFICATION OF THE IDENTITY …"; "United States residents may be required to provide a completed form W-9 and residents of other countries may be required to provide a completed W-8BEN form."

## Team rules (Rules §3, §4)
- "An Eligible Individual may join more than one Team or Organization and … may also enter the Hackathon on an individual basis."
- "If a Team or Organization is entering the Hackathon, they must appoint and authorize one individual (the "Representative") to represent, act, and enter a Submission, on their behalf."
- No maximum team size is stated in the Rules (UNVERIFIED on the form).

## AI-tool and "Built with" disclosure
- **No rule about AI coding tools or AI disclosure was found** in the Rules or the overview page. Nothing forbids or requires disclosure. D-006 declares Claude Code anyway.
- "Built with": no rule found; the form's "Built with" field is UNVERIFIED (standard Devpost field, not seen).
- Related: "An Entrant may contract with a third party for technical assistance to create the Submission provided the Submission components are solely the Entrant's work product and the result of the Entrant's ideas and creativity, and the Entrant owns all rights to them." and "Third Party Integrations: If a Project integrates any third-party SDK, APIs and/or data, Entrant must be authorized to use them…"
- "Using Forge LLMs is completely optional" (overview page).

## Video (Rules §4 Submission Requirements; overview "Demo Video")
- "should be less than five (5) minutes. Judges are not required to watch beyond five minutes;"
- "should include footage that shows the Project functioning on the device for which it was built;"
- "must be uploaded to and made publicly visible on YouTube, and a link to the video must be provided on the submission form on the Hackathon Website; and"
- "must not include third party trademarks, or copyrighted music or other material unless the Entrant has permission to use such material."
- "Create a video that includes footage that explains your Project's features and functionality through a comprehensive demonstration."
- Overview: "Include a video (under 5 minutes) that demonstrates your project and any relevant bonus prize specifics."

## Language (Rules §4 "Language Requirements")
"All Submission materials must be in English or, if not in English, the Entrant must provide an English translation of the demonstration video, text description, and testing instructions as well as all other materials submitted."

## Repository access
**No repository requirement was found.** The Rules and the overview page do not ask for a public repo or source access. (A repo link may be a form field: UNVERIFIED.) A public repo is therefore optional, not required; the install link is required.

## Install access, judge access, test accounts (Rules §4)
- "Functionality: The Project must be capable of being successfully installed in a judge's test environment via an installation link, it must run consistently on the platform for which it is intended, and it must function as depicted in the video and/or expressed in the text description."
- "Provide access to an installation link for the judges and review team to test your application. To create an installation link, follow the instructions to start sharing your app: https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app"
- "Include all necessary instructions to get the app working properly in a judges environment. Detailed instructions must be provided for all configuration steps that must be taken, and any integrations that must be installed and configured."
- Testing: "Access must be provided to an Entrant's working Project for judging and testing by providing an installation link for the Project."
- **Test accounts / a prepared demo site are not required by the rules.** The install link and written configuration steps are. Our demo-site access for judges is therefore optional extra.
- Consequence: the install link is mandatory, so the production deploy + Distribution "Sharing" is mandatory. The ADV and PPW projects must be described as "configuration steps".

## Project requirements
- "Entrants must build an app using Atlassian's Forge platform and integrate with at least one Atlassian product or platform capability (Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph, Rovo)".
- "New & Existing: Projects must be either newly created by the Entrant, not yet published prior to The Hackathon Submission Period, or … must have been updated or rebuilt in the Forge platform after the start of the Hackathon Submission Period and must have a Forge manifest file and include at least one Forge module." (Our history starts 2026-12-07, after 2026-10-27.)
- "Platforms: A submitted Project must run on Atlassian Forge as specified in the Submission Requirements."
- "Financial or Preferential Support: A Project must not have been developed … with financial or preferential support from the Sponsor or Administrator."
- Ownership: "be the original work of the Entrant, be solely owned by the Entrant, and not violate the IP rights of any other person or entity." Open source allowed if licences are complied with. "the Sponsor will have a fully paid, non-exclusive license to use such Submission for judging".

## Category and bonus prize selection
- Categories: "Apps for Software Teams", "Apps for Business Teams", "Apps for Specialized Industries" (ours).
- "Select the Category and Bonus Prizes the Project is submitted into. Provide any applicable write-up associated with the Bonus Prize selected." (plural "Bonus Prizes")
- "The same Submission can win up to one Grand Prize and one Bonus Prize."
- **Can several bonus prizes be ticked?** The rules' plural wording and "win up to one Bonus Prize" suggest several may be entered and one won; the **form itself was not seen**, so this stays **UNVERIFIED**.
- "The Sponsor and Administrator reserve the right to reassign an Project from one Category or Bonus Prize to another if applicable."

## Bonus prizes and their exact conditions (Rules §4, §8; each $1,500 USD, 6 awards)
- **Best Agents:** "All Eligible Submissions that's a Forge app including the rovo:agent module, the rovo:agentConnector module, or apps with reusable rovo:skill and rovo:action modules that other agents can invoke as tools." (we have rovo:agent and reusable actions)
- **Best app with Atlassian MCP:** "All Eligible Submissions that's a Forge app that exposes tools via the Atlassian MCP server using the rovo:mcp module. These can also be combined with open-source skill.md files which users can add to their third party agents." (we have one rovo:mcp tool)
- **Best apps with Teamwork Graph integration:** "All Eligible Submissions that connects data into the graph and/or consumes data from the Teamwork Graph API." (not built)
- **Best Marketplace published app:** "All Eligible Submissions that are published to the Marketplace or submitted for listing. Provide either the link to the listing or link to the Marketplace review ticket." (not pursued)
- Required write-ups per bonus: the rules only say "Provide any applicable write-up associated with the Bonus Prize selected"; the overview says "Provide any necessary materials for the bonus prizes." No format or length is given (UNVERIFIED on the form).

## Text description and technology explanation
- "Include a text description that should explain the features and functionality of your Project."
- "Explain how your project meets the main technology requirement."

## Judging (Rules §6) — equal weights
- Stage One (pass/fail): "reasonably fits the theme and reasonably applies the required APIs/SDKs".
- Stage Two, equally weighted: Technological Implementation ("a genuine, working, non-trivial implementation when tested, not just a shallow wrapper or a single hardcoded demo path"), Design ("a complete, coherent product experience"), Potential Impact ("a credible, specific case for solving a real problem for a real audience"), Innovation/Idea, Presentation ("Does the video clearly demonstrate the project working end-to-end?").
- Note for us: "single hardcoded demo path" and "when tested" make the installable, non-sample-dependent behaviour (first-run message, ADV/PPW steps) a Technology issue.

## Drafts, changes
- "Prior to the end of the Submission Period, you may save draft versions of your Submission … Once the Submission Period has ended, you may not make any changes or alterations to your Submission".
- After the period only changes that remove infringing/PII content may be permitted.

## What the owner must screenshot or paste (form fields not seen)
Open the Codegeist 2026 "Create project" flow yourself and screenshot every page without saving, or paste the field list: project name, tagline, "Built with", try-it-out links, repo link, video URL, image gallery, category and bonus-prize ticks (are several allowed?), per-bonus write-up boxes (length limits), "technology requirement" box, test instructions box, team members, any consent checkboxes.
