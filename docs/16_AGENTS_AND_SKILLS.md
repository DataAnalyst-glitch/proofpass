# 16 — Agents and skills (Claude Code)

Claude Code loads project subagents from `.claude/agents/` and skills from `.claude/skills/`. They are small on purpose: they enforce the lock, they do not add features.

## Subagents (`.claude/agents/`)
| Agent | Use when | May edit code? |
|---|---|---|
| `forge-builder` | Implementing one Jira issue in the Forge app | Yes |
| `qa-verifier` | After every build step: re-run tests, deploy/install checks, verify acceptance criteria from running behaviour | No (reports only) |
| `security-reviewer` | Before marking any write path, portal panel or Rovo action Done | No (reports only) |
| `pack-author` | Writing or updating a country pack JSON from official sources | Pack files only |

Rules for all agents:
- Read `CLAUDE.md` and the relevant docs first.
- No agent approves its own work: builder output is checked by `qa-verifier`; write paths also by `security-reviewer`.
- Never fabricate test results, Jira updates, integration status or official rule values.

## Skills (`.claude/skills/`)
| Skill | Purpose |
|---|---|
| `add-country-pack` | Steps to add a pack (sources → excerpts → rules → conditions → task template → tests) with zero engine changes |
| `phase-report` | Standard FINAL REPORT format used at the end of every phase and every session |

## Tools Claude Code should use
- **Forge CLI** (`forge create/lint/deploy/install/tunnel/logs`).
- **Forge MCP Server** (official, for current Forge docs and manifest validation) — connect in preflight; prefer it over memory for module names and schemas.
- **Atlassian Rovo MCP** (hosted) for the build Jira project only — never for runtime product data.
