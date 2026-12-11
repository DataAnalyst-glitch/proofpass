# Universities: sources (D-056)

ProofPass shows links to the official admissions page of each Group of Eight university. It never fetches these pages
(no egress change: the only fetch host stays `immi.homeaffairs.gov.au`). Each link was checked once, by hand, with a plain
GET (no credentials, redirects followed) on **2026-12-12**.

## Member list

Source: the Group of Eight's own site, https://go8.edu.au/about (HTTP 200, read 2026-12-12). Its Board section lists the
Vice-Chancellors of the eight member universities by institution: The University of Queensland, Monash University,
The University of Sydney, **Adelaide University**, University of New South Wales, The University of Melbourne,
The University of Western Australia, Australian National University.

Note: the Go8 page names **Adelaide University** (not "University of Adelaide"), so the pack uses that name and that
university's own domain.

## Admissions pages

| id | University (as listed by the Go8) | Page used | HTTP | Page title (as served) |
|---|---|---|---|---|
| anu | Australian National University | https://study.anu.edu.au/related-information/information-prospective-international-students | 200 | Information for - Prospective international students \| Study |
| melbourne | The University of Melbourne | https://study.unimelb.edu.au/how-to-apply | 200 | How to apply \| Study at the University of Melbourne |
| sydney | The University of Sydney | https://www.sydney.edu.au/study/international-students.html | 200 | International students - The University of Sydney |
| unsw | UNSW Sydney | https://www.unsw.edu.au/study/how-to-apply/international | 200 | How to apply \| International students \| UNSW Sydney |
| queensland | The University of Queensland | https://study.uq.edu.au/information-resources/international-students | 200 | Study at UQ as an international student - The University of Queensland |
| monash | Monash University | https://www.monash.edu/study/international | 200 | International students – Study at Monash University |
| uwa | The University of Western Australia | https://www.uwa.edu.au/study/how-to-apply/international-applicants | 200 | International applicants \| UWA |
| adelaide | Adelaide University | https://adelaide.edu.au/study/international-students/how-to-apply/ | 200 | How to apply – International students \| Adelaide University |

How each URL was found: from a link on the university's own home page (anu.edu.au, sydney.edu.au, unsw.edu.au, uq.edu.au,
monash.edu, uwa.edu.au, adelaide.edu.au) or, for Melbourne, from its own "How to apply" section. Guessed addresses that
returned 404 were discarded.

## Known limitation

The University of Melbourne publishes one "How to apply" page for all applicants and no separate international page that
could be found from its own site. The link is the official admissions page; it is not specific to international students.

## Not done on purpose

- No university page is fetched or parsed by the app; the links open in a new tab.
- No admissions rules, deadlines, fees or rankings are recorded.
- Re-check the links before any release that relies on them (`verifiedAt` in `app/packs/au-500.json` is 2026-12-12).
