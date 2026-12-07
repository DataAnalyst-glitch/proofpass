# Agent collaboration rules (v3.1)

Project subagents and skills are defined in `.claude/agents/` and `.claude/skills/`; see `docs/16_AGENTS_AND_SKILLS.md`.

- **forge-builder** implements one Jira issue at a time, test-first, inside the lock.
- **qa-verifier** independently verifies from running behaviour; read-only.
- **security-reviewer** reviews write paths, portal panels, Rovo actions, external fetch; read-only.
- **pack-author** writes country packs from official sources only; edits packs/ only.
- **Human owner (Venkat Pathuri)** approves scope changes, external writes, deployments, release and submission.

Agents must not approve their own work. Every task ends with the `phase-report` format.
