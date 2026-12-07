---
name: phase-report
description: Standard FINAL REPORT for every ProofPass phase or work session. Use at the end of every Claude Code task.
---
# FINAL REPORT format

1. **Phase / Jira keys** worked on.
2. **Completed** — each item with evidence (command output, file path, issue link).
3. **Acceptance criteria** — PASS / FAIL / NOT VERIFIABLE per criterion.
4. **Tests** — exact commands and pass/fail counts.
5. **Deploy / install** — environment, version, output proof.
6. **Kill-criteria / fallbacks used** (docs/08), if any.
7. **Blocked** — exact error, owner, next action.
8. **Security / privacy notes** (qa-verifier and security-reviewer verdicts).
9. **Decisions needed from product owner.**
10. **Next step** — the single next prompt/phase recommended.

Never report anything as done without proof. Write "NOT DONE" or "NOT VERIFIED" plainly when true.
