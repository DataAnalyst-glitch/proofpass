// Display helpers for Today's Desk (2.8.1, D-053). Pure, so they are unit-tested without rendering.

// Closing clause of the rule-changes sentence. With no cases nothing has been reviewed, so it makes no review claim.
export const reviewedTail = (desk) =>
  (desk?.cases ?? []).length === 0 ? 'no cases yet, so none reviewed.' : `${desk.metrics.ruleChangesReviewed} fully reviewed by counsellors.`;

// The page already carries Jira's own "Today's Desk" module title. Our own heading is hidden while Setup has not been
// saved (the welcome form); it stays in the configured state, where the Setup form is a change screen.
export const showOwnDeskHeading = (setupInfo) => setupInfo?.saved === true;
