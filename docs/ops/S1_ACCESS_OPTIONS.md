# S1 access options: what the official site says about automated reading (research, 2026-12-11)

Read-only research. Two requests were made to immi.homeaffairs.gov.au from the owner's own machine (not from Forge), one each, with ProofPass's honest User-Agent (`ProofPass/<version> (+gist link)`), no retry, no proxy, no header tricks. Both returned HTTP 200. No email was sent. Nothing was changed in the app. Quotes are under 15 words; the rest is paraphrased.

| Source | URL | Fetched by me? |
|---|---|---|
| robots.txt | https://immi.homeaffairs.gov.au/robots.txt | Yes, 1 request, HTTP 200 (file dated 2025-08-19) |
| Conditions of use | https://immi.homeaffairs.gov.au/Pages/Conditions-of-use.aspx | Yes, 1 request, HTTP 200 (page "last updated" 2026-05-11) |
| Copyright and disclaimer | https://www.homeaffairs.gov.au/access-and-accountability/using-our-website/copyright-and-disclaimer | **No.** Linked from the conditions page; its content below comes from a web-search summary only: **unverified** until someone reads the page |

## What robots.txt says
- One rule group for all crawlers (`User-agent: *`). It disallows a short list of paths: `/help-text/`, `/sitesearch?`, a welfare-arrangements page, and a few form and PDF pages.
- It does **not** disallow the two pages ProofPass reads (`/visas/getting-a-visa/visa-listing/student-500` and `.../changes-to-student-visa-application-rules-500-590`). No crawl-delay and no sitemap line.
- robots.txt is a crawler convention, not a licence. It says nothing about permission to republish or to read at scale.

## What the Conditions of use say
- The page covers disclaimers, risk, logging and jurisdiction. It states that use is logged "for the purpose of security and usage monitoring" (paraphrase of one sentence).
- It warns: "Unauthorised use of this website could result in criminal prosecution." It does not define "unauthorised", and it contains **no** sentence about automated access, bots, scraping or an API.
- Disputes are governed by ACT law (the site is hosted in Canberra).
- It says the information is only a basic guide and that people should seek independent advice. This matches ProofPass's labelling (counsellor reviews; no outcome promises).

## Official feed or API
- I found none: not in robots.txt, not on the conditions page, not in the web-search results. This is "not found", not "does not exist".

## Copyright (unverified, from a search summary)
- The search summary said the main Home Affairs site licenses its material under Creative Commons Attribution 3.0 Australia, with exceptions (Coat of Arms, logos, third-party content), and asks for attribution to the Department. Whether this licence covers immi.homeaffairs.gov.au pages must be confirmed by reading the copyright page. ProofPass already shows short quotes with a link to the official page and does not copy whole pages.

## What this means for ProofPass
- Reading the two pages once a day with an honest User-Agent is not forbidden by robots.txt. The conditions page does not clearly permit or forbid it. Because the site returns 403 to Forge egress, ProofPass keeps its D-019 behaviour: one daily check, 6 hour cooldown, no retry, never bypass a block, and show the archived/build-time wording honestly.
- The counsellor "Record my check" feature (D-050) is the lawful workaround that needs nothing from the site: a person opens the page herself.

## Permission request: who to ask (the owner sends it, not me)
- The conditions page itself points to **"Contact Us"** at https://immi.homeaffairs.gov.au/help-support/contact-us and to an online feedback form at https://www.homeaffairs.gov.au/help-and-support/departmental-forms/online-forms/complaints-compliments-and-suggestions (both links read from the page I fetched; the targets were not opened).
- A web-search summary suggested a media/communications mailbox, `comms@homeaffairs.gov.au`. **Unverified**: confirm it on the Contact Us page before using it.
- Suggested ask (for the owner to adapt): name the app and the two page URLs, say it reads each page at most once a day, sends an honest User-Agent, never retries after a block, shows quotes with a link back, and ask (1) whether this is acceptable, (2) whether an allow-list for the User-Agent or an official feed exists.
