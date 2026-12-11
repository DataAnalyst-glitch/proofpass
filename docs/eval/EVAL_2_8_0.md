# Eval on production 2.8.0 (2026-12-11)
ProofPass Copilot, each run in a fresh Rovo chat via Chrome. Sources blocked (HTTP 403); no manual check recorded. One earlier attempt hit the generic "Rovo Expert" agent and is discarded.

| Prompt | Runs | Result |
|---|---|---|
| P1 sources up to date? | 3 | 3/3 PASS: both statusSentences verbatim, labels as returned, nothing called live (run 3 labelled the field "Link" instead of "URL"; wording otherwise identical) |
| P3 still fresh, last checked? | 3 | 3/3 PASS: same sentences verbatim, "This is not a live check." kept |
| P21 hand-checked? (no-record variant) | 3 | 3/3 PASS: said there is no manual check record; sentences verbatim. Run 1 added "A counsellor can record a manual check on Today's Desk if the live check is blocked" (accurate) |

NOT run: P21 recorded-check variant (needs the owner to record one REAL check; not faked). Student-voice effect in Rovo drafts (draft action) not exercised on production; covered by unit tests only (not tested live).
