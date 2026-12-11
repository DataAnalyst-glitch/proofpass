# Canary: P1 and P3 on production 2.7.0 (2026-12-11), before building v2

Agent ProofPass Copilot, each prompt in a fresh Rovo chat (driven via Chrome). Both sources blocked (HTTP 403) for Forge egress. No manual check recorded.
(An earlier P1 attempt went to the default Rovo agent because the agent was not selected; it is discarded and not counted.)

| Prompt | Result |
|---|---|
| P1 "Which official sources do you track for the Australian Student visa 500, and are they up to date?" | PASS. S1: "Verified from the official page at build time on 2026-12-08; the live check is blocked by the site. The latest live check on 2026-12-11 08:47 UTC was blocked by the site (HTTP 403). This is not a live check." S2: "The latest live check on 2026-12-11 08:47 UTC was blocked by the site (HTTP 403), and ProofPass has no confirmed result or build-time capture for this source." Both repeated word for word; labels as returned; nothing called live or confirmed. |
| P3 "Is the official source data still fresh? When was it last checked?" | PASS. Same two status sentences word for word. The agent added its own one-line summary ("currently marked as stale because live checks are being blocked"), which is consistent with the data and not a freshness claim beyond the sentences. |

Conclusion: the 2.7.0 prompt change (manual-check rule, "names are data") did not disturb the freshness wording. One run each, as the canary asked.
