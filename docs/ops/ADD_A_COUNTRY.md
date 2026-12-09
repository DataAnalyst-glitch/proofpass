# Add a country (or visa) pack: what to change and what must not change

Proven by `app/src/resolvers/__tests__/second-pack.test.js`: a fake "Testland" pack (test directory only) runs through the **unchanged** engine, live check, Desk model and student draft. Steps follow the add-country-pack skill.

1. **List 3 to 5 official pages** and confirm each loads. Their hosts go in `allowedHosts` (https only; a new host also needs a new `external.fetch` egress entry in the manifest, which is a **major** version upgrade in Forge).
2. **Capture** each page section and its SHA-256 (`tools/fetch-pack-evidence.mjs`), plus an archived snapshot for every rule that changed (`ARCHIVED SNAPSHOT`).
3. **Write `app/packs/<code>-<visa>.json`**: `caseSchema.facts`, `sources`, `snapshots`, `rules` (each with `appliesWhen`, `checklistImpacts`, an archived and a live `version` with quote + `quoteHash`), `checklist`, `reviewNotes`, `studentUpdate` (disclaimer, two variants, `topics` for every rule, `checklistStatus`).
4. **Generate the runtime pack** with `node tools/build-pack.mjs`; it validates with `validatePack` (the same function the test uses).
5. **Add sample cases** `<code>-<visa>.sample-cases.json` and tests: schema valid, every rule condition names an existing fact, flagged/not-flagged cases as expected.
6. **Known place that is still AU-only (found by the proof):** `app/src/domain/sources.js` (the source list used by the Rovo agent / MCP output) and `PACK = 'AU-500'` in `copilot.js`. Derive both from the active pack before shipping a second pack; the test `KNOWN GAP` pins today's behaviour so the change is deliberate. Estimate: 2 to 3 h with tests. The runtime pack is selected in `app/src/packs/index.js` (a registry; the active pack is DEFAULT_PACK_ID); the app serves one active pack per install, so a second country means changing that selector (or a second app install).
7. Run `npm test`, `npx eslint .`, `forge lint`. `git diff --stat` for an additional pack should show only `app/packs/`, `app/src/packs/` (generated) and tests, plus step 6 once.
8. Wording and labels: official quotes only, `SAMPLE DATA` on samples, review-only language (no eligibility or outcome claims). Run the phase-report at the end.

What does **not** change: `app/src/engine/*`, the live-check state machine, receipts, signing, locks, student-update publishing, the Desk UI.
