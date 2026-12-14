# 17 — Preflight checklist

Complete in order, one step at a time. Nothing is built until Section A and B are all ✅. Record evidence (screenshot or command output) for each line.

## A. Owner-only steps (need your logins — Claude cannot do these)
| # | Step | Done when |
|---|---|---|
| A1 | Read Codegeist 2026 **full rules** on Devpost: India not excluded; AI coding tools not forbidden; submission requirements | Notes saved in docs/12 |
| A2 | Create Atlassian developer site (go.atlassian.com/cloud-dev) with **Jira** | Site URL noted |
| A3 | Add **Jira Service Management** and **Confluence** to the same site | Both open from the app switcher |
| A4 | Check **Rovo** is enabled on the site (Admin → Rovo / Atlassian AI) | Rovo chat opens, or recorded as unavailable |
| A5 | Create a JSM service project for runtime cases (key `ADV`) and a customer test account (second email) | Customer can log into the portal |
| A6 | Create Atlassian **API token** (id.atlassian.com → Security → API tokens). Never paste it into chat or Git | Token stored privately |
| A7 | Install **Node.js 22 LTS**; install Forge CLI `npm install -g @forge/cli`; run `forge login` yourself | `forge whoami` shows your account |
| A8 | Unzip this pack into the project folder; `git init`; create private GitHub repo | First commit pushed |
| A9 | Claude desktop app: open this chat, + → Add folder → project folder (lets Claude verify on your computer) | Folder visible to Claude |

## B. Claude Code setup (done by the Phase 0 prompt, verified by Claude)
| # | Step | Done when |
|---|---|---|
| B1 | Claude Code CLI opens in project folder, reads CLAUDE.md | Summary of lock returned |
| B2 | Forge MCP Server connected to Claude Code | A Forge docs/manifest tool call succeeds |
| B3 | Atlassian Rovo MCP connected (OAuth) for the build Jira project `the build tracker` | Issue read succeeds |
| B4 | `.claude/agents` and `.claude/skills` recognised | Agents/skills listed |

## C. Phase 0 spikes (docs/08 kill-criteria) — Dec 8
Forge app install on Jira+JSM · `queuePage` · portal request panel as customer · Forge fetch of one Home Affairs page + hash · `rovo:agent` + one action · `rovo:mcp` (optional) · Confluence page write · Marketplace vendor account (optional). Each: PASS / FAIL + fallback chosen.

## D. Before each build phase
- Previous phase FINAL REPORT reviewed; qa-verifier verdict READY.
- Jira issues for the phase exist with acceptance criteria.
- Git clean; last commit pushed.

## E. Before submission (Dec 20–22)
- Fresh install on a second site works; installation link generated.
- Prepared demo site + counsellor (agent) and student (customer) test accounts for judges.
- Video < 5 min, public on YouTube, real footage; labels visible.
- README: problem, solution, architecture, modules + scopes, install, test steps, limitations, "Built with Claude Code".
- Devpost form: category Specialized Industries; bonus Best Agents (+ MCP / Marketplace only if real).
- Re-read full rules once more. Submit by **Dec 22, 8:00 PM IST** (deadline Dec 23, 1:30 AM IST).
