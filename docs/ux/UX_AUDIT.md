# Today's Desk UX audit (Part 1: Desk and navigation)

Scope: `app/src/frontend/desk.jsx`, UI Kit only, app 5.8.0 (before) and 5.9.0 on development (after). Site: one-atlas-zugj (SAMPLE DATA).
Screenshots: `docs/ux/before/` and `docs/ux/after/` (taken in Chrome on the deployed Desk).
"Clicks" = clicks from the Today's Desk entry in the project sidebar. "Live" = I did it in the browser. "Code" = read from the code only.

## UI Kit inventory (@forge/react 12.6.1, checked in node_modules)
Available and used: Box (xcss with colour tokens `color.background.danger.subtler`, `color.border.danger`, `color.border`, `elevation.surface.sunken`, `border.width`), Stack, Inline, Heading (`as` h1 to h6), Text (`color`, `weight`, `size`), Lozenge (`isBold`), Button (`spacing`, `appearance`), Link (`openNewTab`), Tooltip, DynamicTable, SectionMessage, EmptyState, Modal, Spinner.
Available, not needed: Tag, Badge, Icon, ButtonGroup, LinkButton, Pressable. Not available: VisuallyHidden. Icon glyph names `warning`, `error`, `info` are not in the installed glyph list, so status is shown with text lozenges instead of icons.

## Findings

| # | Task | Finding | Severity | Fixed? |
|---|---|---|---|---|
| 1 | a | Nothing says what to do first. Ten identical rows, ten identical "Review" buttons, "Check now" was the only primary button. | blocker | yes: "Start here" card, one primary Review button |
| 2 | a | Three metric cards look the same; the one that matters (6 cases needing review) has no colour or status word. | major | yes: danger tone + "Needs attention" text |
| 3 | a | Header was three text lines plus a lozenge; metric explanations always visible and long. | major | yes: one heading, two subtle lines; explanations in Tooltips |
| 4 | b | Top case not distinct; "Review ADV-5" and "Open case" unclear (open case left the Desk in the same tab). | major | yes |
| 5 | c | After Confirm the success message appears at the top of a long, scrolling window, away from the button. (Code; not run live because it writes to Jira.) | major | yes: "Saved" / "Not saved" status in the always-visible footer |
| 6 | d | Official sources are below the 10-row table (off screen). | major | yes: one-line source summary near the top |
| 7 | d | Blocked source showed a yellow "Live check failed" lozenge and "(by the earlier impact check) · live check failed (blocked by the site, HTTP 403)". Looked like an error, used internal wording. | major | yes: neutral "Live check blocked", plain sentence with the date |
| 8 | e | Footer button said "Close"; "Open case" navigated away in the same tab, so coming back meant the browser Back button. | major | yes: "Back to Today's Desk"; Jira links open in a new tab |
| 9 | all | Jargon: "re-verify", "superseded", "fingerprint", "dossier", "Actions", "#". | major | yes (display wording only) |
| 10 | all | Error state said "Something went wrong" with no next step; check-sources success had no message. | minor | yes |
| 11 | e | Escape closes the window (works). Focus returns to the Review button (Live: Esc then Tab moved to the next control after the button, so focus was on the button). | minor | no change needed |
| 12 | f | Student portal: the update panel has a heading and an empty-state text; not exercised live (needs a customer login). | Not exercised in this audit | Part 2 |
| 13 | g | Student portal: official source links are inside the update text and are only linked if they match a stored citation (code). | Not exercised in this audit | Part 2 |
| 14 | b | Case window: long, five tabs, no summary of "why flagged" at the top; each rule change repeats two quote boxes. | major (not a blocker) | not in Part 1, see Part 2 list |
| 15 | all | SAMPLE DATA lozenge repeats on every row (kept: it is a required label). | minor | kept |

## Click counts, before and after

| Task | Before | After | Notes |
|---|---|---|---|
| a Know what needs attention | 1 click, then scan 10 rows | 1 click, answer visible without scrolling | clicks equal, scanning removed (Live) |
| b Open the top case and see why | 1 click (one of 10 identical buttons) | 1 click (the only primary button) | "why" chips sit in the Start card next to the button (Live) |
| c Confirm a decision and know it saved | 4 clicks, confirmation off screen | 4 clicks, "Saved" visible in footer | open, pick decision, choose Confirm, press Confirm (Code, not run live) |
| d Check source freshness | 0 clicks, scroll, read a yellow "failed" | 0 clicks, no scroll for the summary; 1 scroll for details | Live |
| e Back to the Desk from a case | 1 click (Close) or Esc; "Open case" needed browser Back (1) | 1 click (Back to Today's Desk) or Esc; Jira links open in a new tab, so no return trip | Live |
| f Student finds the update | not measured | not measured | Part 2 |
| g Student finds the source link | not measured | not measured | Part 2 |

Honest read: click counts barely move because the Desk was already shallow. The gain is in time to decide (first-glance cue), in not hiding or alarming over the failed live check, and in not leaving the Desk by accident.

## Not measured in this audit
- A full keyboard-only walk (Tab through every control) was not done; only open, Escape, focus return and Tab-after-close were checked in the browser.
- Screen-reader labels: UI Kit Lozenge has no aria-label prop, so lozenges rely on their visible text. Button names include the case key ("Review ADV-5"). Not tested with a screen reader.
- Student portal (tasks f, g): not exercised live.

---

# Part 2 and the calm pass (app 5.9.x, 2026-12-09)
Screenshots: `docs/ux/part2/`. Everything below was done in UI Kit only. Live checks were on SAMPLE ADV-2 and the Desk; ADV-2 was restored afterwards (see Restore).

## Calm pass (owner feedback: too much colour)
Rules applied: one strong colour per section; red only for what needs action; every other fact neutral; text always repeats colour.
| Before (Part 1) | After |
|---|---|
| Full-width red "Start here" banner | Neutral card with a thin blue border; blue "Start here" label; the one primary button |
| Red-filled "Cases needing review" card, two plain cards of other heights | Three identical neutral cards, same height and structure (number, label, note, "How is this counted?"); only the number "6" is red text with a small "Needs attention" label |
| Yellow and red fills on top-3 cells | No fills; a small "Start here" label on rank 1 only |
| Every chip coloured, intake repeated in the chip and the column | Colour only for unreviewed rule changes, replaced decisions and "Needs counsellor confirmation"; all other facts neutral; intake chip removed from the table (the Intake column has it); a case with nothing else shows "Nothing flagged" |
| SAMPLE DATA purple on every row | Purple once (page header); neutral on rows, card and window; label kept everywhere |
| Sources summary lozenge green or grey | Neutral; blocked source still neutral with the plain sentence and date |
Contrast and dark theme: all colours are Atlassian tokens (`color.text.danger`, `color.border.information`, `elevation.surface.sunken`), which are AA by design and switch with the theme. I did not measure contrast ratios and did not switch the site to dark theme: not measured in this audit.

## Part 2 findings
| # | Area | Finding | Severity | Fixed |
|---|---|---|---|---|
| 1 | Case window | No plain "why is this flagged" at the top; the reason was spread across chips and each rule block | major | yes: "Why this case is flagged" box built from existing impacts, checklist and chips, with a "Next:" line |
| 2 | Case window | Two quote boxes repeated for every rule, so the window was very long | major | yes: "Show official wording" per rule, collapsed; quotes, links and dates unchanged |
| 3 | Case window | After an action the result was at the top of a scrolling window | major | yes: result now sits in the fixed header, so it is visible without scrolling; includes a "Go to Student update" button after a decision |
| 4 | Case window | Tab names: "Receipts", "(n published)" | minor | yes: "Decisions", "Student update (n sent)"; five tabs kept (merging would change structure) |
| 5 | Publish | One long form; Telugu block always open; confirmation did not say who sees it | major | yes: three numbered steps; Telugu collapsed and optional; truthful confirmation (see wording) |
| 6 | Publish | The success message was below the fold | major | yes: also shown in the header |
| 7 | Publish | A second click on the same text could be tried | minor | yes: button stays off after publishing the same text, with a "Published" label (the server also answers "already published") |
| 8 | Preview | The draft label ("Draft — needs counsellor approval") looked like part of what the student sees | minor | yes: shown as "Not shown to the student" |
| 9 | Portal | Disclaimer only at the very bottom; language and SAMPLE labels in colour; the official link split over three lines in the narrow side column | major | yes: disclaimer first in a blue info box; "Sent by your counsellor on <date>"; one link per row with its date under it; language label only when not English |
| 10 | Regression | My calm pass deleted the `quoteBox` style, so expanding official wording crashed the page. Found by the keyboard walk, fixed and redeployed. | blocker (caught before close) | yes |
| 11 | Desk | "Why ranked" cell was empty for a case with only an intake fact | minor | yes: "Nothing flagged" |

## Publish wording used (true to the code)
"Who sees it: the requester of ADV-2 and anyone added as a participant on that request, in the ProofPass panel of the customer portal. It shows the English text above, the official source links, and the line 'This is an update from your counsellor, not a visa decision.' By publishing you confirm you have reviewed and approved this text. It cannot be unpublished: ProofPass has no unpublish. If something is wrong, publish a corrected update; the newest update is shown first."
After publishing: "Published on <date>. ... ProofPass sends no email; the student sees it when they open the request in the portal."
Checked in code: portal access is requester or participant only (`domain/case-view.js`, `domain/access.js`); no unpublish or notification code exists; the portal lists newest first.

## Student portal panel (live, SAMPLE ADV-2, temporary participant)
Method: added the owner's admin account as participant, viewed the portal, removed it (participants 0 each time). Seen: published state (disclaimer box, SAMPLE DATA label, sent date, plain text, one official link) and empty state ("No updates from your counsellor yet. Your counsellor will post updates about your request here."). No internal note, decision receipt, follow-up task or staff text appeared in the panel or the request activity. The panel sits in the narrow right-hand column of the portal, so it is always "mobile width": text wraps cleanly. Reading level: short sentences, "your counsellor", no rule IDs. Not measured in this audit: the one-link-per-row change was deployed after the last published-state view (I saw the empty state only); a phone-sized browser window; a real student login.

## Keyboard and screen reader
Done in the browser: Tab to the Review button, Enter opens the window and focus moves inside it, Tab then Enter expands the official wording, Escape closes, and focus returns to the "Review ADV-5" button (ring seen). Tab order on the Desk: Review, Open in Jira, then the metric "How is this counted?" buttons, then the table. Buttons carry the case key in their name ("Review ADV-5", "Open ADV-5 in Jira"); the read_page tree showed the tabs, the combobox "Your decision" and the buttons with names. NOT DONE: Tab through every tab and the publish step by keyboard end to end; a real screen reader; checking the Telugu checkbox label by keyboard.

## New-user test (me walking the 5 tasks cold on the live Desk)
| Task | Clicks | Hesitation points |
|---|---|---|
| 1 Open the top case | 1 (Review ADV-5 in the Start card) | none |
| 2 Understand why it is flagged | 0 extra (box at the top of the window) | the three-sentence box is clear; "Rule changes" tab is already open |
| 3 Confirm a rule decision | 4 (Review, open the decision list, pick Confirm, press Confirm) | the decision list is a dropdown that opens over the note field; the "Saved" message appears in the header at once and offers "Go to Student update" |
| 4 Publish a student update | 3 after the decision (Go to Student update, Approve and publish, Yes publish), 7 from the Desk | preview shows the draft in full; the Telugu step is collapsed so it does not distract; the "Not shown to the student" note is small |
| 5 Check source freshness | 0 clicks, 0 scroll for the summary line; 1 scroll for the table | "Sources partly confirmed" is neutral, so a first-time user may not notice it; the detail row says what happened |
Honest limits: this is my own walk, not a test with a person, so hesitation points are my judgement.

## Restore
After the live test: `--reset-review --apply` removed 1 receipt property, 1 student-update property, 1 comment and 1 follow-up task (PPW-5) from ADV-2 and restored the SAMPLE facts; "Reset demo metrics" (the app's admin button, typed confirmation) cleared the SAMPLE decision count; `--verify` printed VERIFY OK; the dry run shows 0 to remove; participants on ADV-2 are 0.

## Part 3: card tints (2026-12-09, D-039)
Owner feedback: metric cards felt empty. Tokens (default light theme values read from the installed @atlaskit/tokens): "Cases needing review" `color.background.accent.orange.subtlest` (#FFF5DB), "Rule changes reviewed" `accent.blue.subtlest` (#E9F2FE), "Median review time" `accent.purple.subtlest` (#F8EEFE; also used for the first card when nothing needs review). Before: `elevation.surface.sunken` with a border. After: tint only, no border, no shadow. Start here card: blue subtlest background, thin information border kept. Case "Why this case is flagged" box: blue subtlest. Only the "6" and its "Needs attention" lozenge stay danger-coloured.
Contrast computed from token values (WCAG formula): body text #292A2E on the tints 12.6 to 13.2:1; subtle text #505258 6.9 to 7.2:1; danger text #AE2E24 5.7 to 6.0:1. All AA. Dark mode not measured.
Screenshots: docs/ux/tints/before-desk.jpg, after-desk.jpg, after-case-window.jpg. Smoke check (D-037): Desk, case window, Official wording expanded, Student update tab all rendered, no console errors.
