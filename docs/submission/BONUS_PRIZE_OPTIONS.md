# Bonus prize options and ProofPass fit (2026-12-10)

Source: https://codegeist2026.devpost.com/rules (Rules §4 and §8). The quotes are copied from `RULES_VERIFIED.md`, which was read from that page on 2026-12-10. They were **not re-fetched in this task**. Each bonus is $1,500 USD, 6 awards. "The same Submission can win up to one Grand Prize and one Bonus Prize." The submission form was never seen, so whether several bonus prizes can be ticked is UNVERIFIED (RULES_AUDIT B7 notes a single-choice dropdown).

| Bonus prize | Exact requirement (quote) | Qualifies? | Evidence we have |
|---|---|---|---|
| Best Agents | "All Eligible Submissions that's a Forge app including the rovo:agent module, the rovo:agentConnector module, or apps with reusable rovo:skill and rovo:action modules that other agents can invoke as tools." | Yes | `rovo:agent` (ProofPass Copilot) plus 6 reusable `rovo:action` GET actions in `app/manifest.yml`; golden question 1 passed on production 2.1.0 after a prompt fix (Part 2B report, row 7) |
| Best app with Atlassian MCP | "All Eligible Submissions that's a Forge app that exposes tools via the Atlassian MCP server using the rovo:mcp module. These can also be combined with open-source skill.md files which users can add to their third party agents." | Yes, narrowly | One `rovo:mcp` tool, `get-official-sources`; called from Claude Code against production on 2026-12-10 with correct labels (Part 2B report, row 8). No skill.md file exists. The admin must switch on MCP, so a judge has one extra step |
| Best apps with Teamwork Graph integration | "All Eligible Submissions that connects data into the graph and/or consumes data from the Teamwork Graph API." | No | Not built |
| Best Marketplace published app | "All Eligible Submissions that are published to the Marketplace or submitted for listing. Provide either the link to the listing or link to the Marketplace review ticket." | No | No listing or review ticket |

## Recommendation (your decision)
**Best Agents.**
- It is the strongest fit. The agent is the main product surface, and it has six tools and the most tested evidence.
- Risk: it is probably the most crowded bonus, since many Forge entries include a Rovo agent. Agent answers are best-effort, and one golden answer failed before the prompt rule was added.

**Best app with Atlassian MCP** is the alternative.
- The field may be less crowded, and our proof is now real.
- Risk: we expose a single, read-only, source-status tool with no case data. A judge may see that as thin. The tool needs an admin switch, and a judge who skips it sees nothing. The tool also reports "blocked" sources, which is honest but less impressive.

Reasoning for the pick: a bonus write-up needs one clear story. Best Agents lets us describe the whole journey, and MCP stays as the one-paragraph extra already in `DEVPOST_FIELDS_DRAFT.md`. If the form turns out to allow several bonus ticks, tick both and keep the MCP write-up short and factual. Either way, do not claim Teamwork Graph or Marketplace.
