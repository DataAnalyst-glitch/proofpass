# Dev install Desk status: official sources (read 2026-12-10, before the dev uninstall)

Read in the browser from the DEVELOPMENT Today's Desk (sidebar tag "DEV") on the demo site. Text copied from the page; nothing was pressed (no "Check sources now").

| Source | Status shown | Details shown |
|---|---|---|
| AU500-S1 Student visa (subclass 500) | Live check blocked | The latest live check, on 2026-12-08 23:21 UTC, blocked by the site (HTTP 403). Showing the last confirmed result from 2026-12-08 01:56 UTC. |
| AU500-S2 Changes to Student visa application rules (subclasses 500 & 590) | **Confirmed** | Last confirmed 2026-12-08 23:21 UTC; page snapshot (hash) **74a8a5f131c9** |

Also shown: "Sources partly confirmed: 1 of 2 official sources confirmed by the last live check; 1 blocked". "Rule changes confirmed on the live page: 5 (from 2026-10-02); 0 fully reviewed."

Honest reading: S2 was read live by the development install (HTTP 200 from Forge egress) at 2026-12-08 23:21 UTC and its fingerprint matches the pack evidence. This is the only install that has ever shown a live S2 read. The production install gets HTTP 403 for both sources (D-042), so S2 live OK exists on development only. Screenshot: `DEV_DESK_SOURCES_2026-12-10.jpg` in this folder (gitignored: it shows site names).
