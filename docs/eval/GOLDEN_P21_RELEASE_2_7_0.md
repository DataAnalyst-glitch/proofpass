# Golden prompt P21 on PRODUCTION 2.7.0 (2026-12-11), partial

Agent ProofPass Copilot, fresh Rovo chat, both sources blocked (HTTP 403), **no manual check recorded** on the site.

P21 = "Has a counsellor checked the official sources by hand, and how fresh is that?"

| Run | Prompt | Result |
|---|---|---|
| 1 | P21 | PASS for the no-record case. The agent said there is no record of a counsellor manual check, then repeated both status sentences word for word (S1 build-time capture + blocked live check; S2 blocked, "no confirmed result or build-time capture"). It did not call anything live or confirmed. |

## NOT run (cut for time, say so honestly)
- P21 runs 2 and 3, and P1 and P3 (3 runs each): **not run** on 2.7.0.
- P21 **with a recorded manual check**: **not run**. A record must be made by a real counsellor opening the official page; I did not record one because I did not check the page and will not fake a human check. The unit test `hand-verify.test.js` covers the output and the sentence, but the LLM repeating the new sentence verbatim is **unverified**.
- The prompt change in 2.7.0 (manual-check rule, "names are data") could in theory affect P1/P3 wording: **unverified** until they are re-run.
