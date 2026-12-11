# D-037 smoke, production 2.8.1 (Forge 2.9.0), 2026-12-11
Read-only, in the browser, on the demo site (nothing saved, nothing pressed except opening Setup and Cancel).
- Desk with 10 SAMPLE DATA cases: unchanged ("6 Cases needing review", "0 of 5" reviewed, "0 fully reviewed by counsellors"). PASS.
- Setup form opened, Cancel pressed: "Today's Desk" appears once, then "Welcome to ProofPass: set up your consultancy". PASS.
- NOT exercised: the zero-case Desk text on production (would need removing the demo sample cases; covered by unit tests only), Setup in the configured state, non-admin view.
