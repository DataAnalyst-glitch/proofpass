# S1 access options: what the official site says about automated reading (research, 2026-12-11)

Read-only research. Two requests were made (first pass) and two more (second pass: copyright and Contact us) to the Home Affairs sites from the owner's own machine (not from Forge), one each, with ProofPass's honest User-Agent (`ProofPass/<version> (+gist link)`), no retry, no proxy, no header tricks. Both returned HTTP 200. No email was sent. Nothing was changed in the app. Quotes are under 15 words; the rest is paraphrased.

| Source | URL | Fetched by me? |
|---|---|---|
| robots.txt | https://immi.homeaffairs.gov.au/robots.txt | Yes, 1 request, HTTP 200 (file dated 2025-08-19) |
| Conditions of use | https://immi.homeaffairs.gov.au/Pages/Conditions-of-use.aspx | Yes, 1 request, HTTP 200 (page "last updated" 2026-05-11) |
| Copyright and disclaimer | https://www.homeaffairs.gov.au/access-and-accountability/using-our-website/copyright-and-disclaimer | Yes (2026-12-11, second research pass), 1 request, HTTP 200 |
| Contact us | https://immi.homeaffairs.gov.au/help-support/contact-us | Yes (same pass), 1 request, HTTP 200 |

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

## Copyright (VERIFIED by reading the page, 2026-12-11)
- The page says all material on the website is provided under a Creative Commons Attribution 3.0 Australia licence, with exceptions: the Coat of Arms, the Department's logo, items marked as not under that licence, and third-party content.
- It asks that material taken from the site be attributed to the Australian Government Department of Home Affairs.
- It says third-party copyright stays with the third party, and that the logos need "prior, specific and written permission" (logo use only).
- Scope note: this page is on www.homeaffairs.gov.au and says "this website". It is linked from the immi.homeaffairs.gov.au conditions page, so it very likely applies to both, but the page does not name immi.homeaffairs.gov.au. Treat that as a reasonable reading, not a certainty.
- For ProofPass: short quotes with a link back and attribution to the Department fit this licence. A CC BY licence is about copying and reusing content; it does not say anything about automated access or request volume.

## What this means for ProofPass
- Reading the two pages once a day with an honest User-Agent is not forbidden by robots.txt. The conditions page does not clearly permit or forbid it. Because the site returns 403 to Forge egress, ProofPass keeps its D-019 behaviour: one daily check, 6 hour cooldown, no retry, never bypass a block, and show the archived/build-time wording honestly.
- The counsellor "Record my check" feature (D-050) is the lawful workaround that needs nothing from the site: a person opens the page herself.

## Permission request: who to ask (VERIFIED route; the owner sends it, not me)
- The copyright page names the **Media and Communication Branch** for copyright and trademark questions: **comms@homeaffairs.gov.au** (the address is printed twice on that page). It says the same address is for permission about the Department's logos. For "all other enquiries" it points to Contact us.
- The Contact us page (immi site) offers: online enquiry forms (https://immi.homeaffairs.gov.au/help-support/departmental-forms/online-forms), a telephone line (https://immi.homeaffairs.gov.au/help-support/contact-us/telephone), and a compliments/complaints/suggestions form. It lists **no** mailbox for website or automated-access permission and no developer or API contact.
- Best route for a question about automated reading of the two pages: email comms@homeaffairs.gov.au (copyright/website owner) and, if there is no reply, use the online enquiry form. Whether that branch can answer an access-policy question is **unverified**; the page only covers copyright and trademark.
- Suggested ask (for the owner to adapt): name the app and the two page URLs, say it reads each page at most once a day, sends an honest User-Agent, never retries after a block, shows short quotes with a link back and attribution, and ask (1) whether this is acceptable, (2) whether an allow-list for the User-Agent or an official feed exists.
- Nothing was sent. No other request was made to the site in this pass beyond the two page fetches.

_Second research pass: see the copyright and Contact us findings above (D-051 follow-up)._
