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
| 12 | f | Student portal: the update panel has a heading and an empty-state text; not exercised live (needs a customer login). | not verified | Part 2 |
| 13 | g | Student portal: official source links are inside the update text and are only linked if they match a stored citation (code). | not verified | Part 2 |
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

## Not verified
- A full keyboard-only walk (Tab through every control) was not done; only open, Escape, focus return and Tab-after-close were checked in the browser.
- Screen-reader labels: UI Kit Lozenge has no aria-label prop, so lozenges rely on their visible text. Button names include the case key ("Review ADV-5"). Not tested with a screen reader.
- Student portal (tasks f, g): not exercised live.
