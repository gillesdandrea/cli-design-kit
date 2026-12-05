# Does a brick need an MCP server?

**No, not as a rule.** The CLI plus a skill file is the one surface that reaches Claude Code, Codex and IBM Bob today. An MCP server is an option for a brick that meets one of four conditions below, and then it is a subcommand of the same binary, generated from the same verbs. Serving the skill over MCP is not worth building now: only Claude Code consumes it, in beta.

The evidence was read on 2026-12-05: the documentation of the three harnesses and the published comparisons named below.

## What the three harnesses share

| | Claude Code | Codex CLI | IBM Bob |
|---|---|---|---|
| Reads a `SKILL.md` folder, description first, body on demand | yes | yes | yes |
| Skill directories | `.claude/skills`, `~/.claude/skills`, plugins | `.agents/skills`, `~/.agents/skills`, plugins | `.bob/skills`, `~/.bob/skills` |
| SessionStart hook whose output enters the context | yes, 10,000 characters | yes, about 2,500 tokens, after the user trusts the hook | yes, in trusted folders |
| `AGENTS.md` | yes, when there is no `CLAUDE.md` | yes | yes |
| Shell tool | yes | yes, sandboxed, network off by default | yes |
| MCP tools | yes | yes | yes |
| MCP tool definitions deferred until needed | yes, by default | yes, by default since v0.142.2 | **not documented; definitions are in the prompt** |
| MCP prompts | a command the user types | **not supported** | in the slash menu, details not documented |
| MCP resources readable by the model | yes | per a GitHub issue; the official page is silent | not documented |
| Skills served over MCP (SEP-2640) | public beta, v2.1.331 or later, not in `claude -p` or the SDK | **not supported** | **not possible yet**: Bob Shell does not speak MCP revision 2026-07-28 |

The four rows that all say "yes" are the skill file, the hook, `AGENTS.md` and the shell. A brick that uses those four reaches all three harnesses. No MCP route does.

For Bob the bricks install into `.bob/skills`, the documented directory (the owner, 2026-12-05).

## The cost of an MCP server, weighed

**Context.** In Claude Code and Codex the standing cost of a small server is now its tool names and its instructions, because definitions are deferred. In Bob the definitions are loaded up front. A server of six tools comes to an estimated 2,000 to 2,300 tokens in every Bob session (inferred from mdmem's source, not measured). One of eighteen tools would cost about three times that, which is a reason to make it opt-in.

A skill costs its description (a few dozen tokens) until it is used, in all three.

**Measured results.** The controlled comparisons found the same success rate through a CLI and through MCP with current models (Zechner 2025, Arize 2026, Scale Labs 2026). The large multipliers against MCP measured servers of 40 tools or more loaded up front. What stays in the CLI's favour is composition (pipes, filters, loops) and keeping large outputs out of context. What stays in MCP's favour is fewer turns. For a brick with a handful of verbs neither is large.

**A finding that matters for a brick with both surfaces.** When Scale Labs offered both, models "almost always fell back to MCP". A brick that ships both has to say which one to use, or the CLI's composition is lost.

**Upkeep.** A second surface has to be tested in three harnesses, and its tool descriptions drift from the skill unless both are generated from one source. One brick generates both from its verb table. mdmem does not: its CLI says `add` and `doctor` where its tools say `memory_write` and `memory_check`, and the overwrite rule differs (`--force` against `if_version`).

## When a brick should have one

A brick gets an MCP server when at least one of these holds:

1. **The write has to happen outside the agent's sandbox.** Codex blocks the network and writes outside the workspace by default, so a CLI that writes to a store in the home directory asks for approval on every call. This is mdmem's recorded reason (ADR 0003), and it is a good one.
2. **The client has no shell.** Claude Desktop and chat clients cannot run a local binary.
3. **Each verb needs its own approval.** A rule on command text is not a security boundary; a rule on a tool name is closer to one.
4. **The call needs a live session or a question to the user in the middle** (subscriptions, elicitation).

The ticket brick is decided when it is designed: if its adapter writes outside the workspace or calls the network (Jira, GitHub Issues), condition 1 holds in Codex.

## The shape, when there is one

- **A subcommand of the same binary**: `<brick> mcp`, over stdio. Both bricks that have one already do this.
- **Generated from the same verb definitions as the CLI.** Tool name = command path with underscores (`run_status`), a rule a test enforces. The description is the verb's help paragraph. If the two surfaces must differ, as in mdmem, the difference is recorded with its reason.
- **Few tools.** Only the verbs an agent calls in a turn, not setup or human commands.
- **Annotations on every tool** (`readOnlyHint`, `destructiveHint`, `idempotentHint`) and an output schema where the result is structured.
- **A short `instructions` string**: what the tools are for, when to prefer the CLI, and "run `<brick> --skill` for the guide". Claude Code injects it (up to 4,096 characters) and Codex reads it.
- **Opt-in at install**, never installed by default: `<brick> setup <agent> --mcp`.

## The skill over MCP

Three vehicles exist. None reaches all three harnesses.

| Vehicle | Reaches | Verdict |
|---|---|---|
| Skills extension (SEP-2640, `skill://<name>/SKILL.md`) | Claude Code only, beta | **wait**; re-check when Codex issue #48000 moves or Bob Shell supports revision 2026-07-28 |
| A prompt holding the skill | Claude Code and Bob Shell, and only when the user types it | no |
| A plain resource holding `SKILL.md` | the model can read it in Claude Code, perhaps in Codex | harmless, and free once the skill is embedded: serve the same bytes as `--skill` prints |

So: a brick that has an MCP server points to its skill from `instructions`, and may also serve the skill as a resource from the same embedded text. It does not rely on either. The stub installed by `<brick> setup` remains the way the skill is found (see [`skill-in-cli.md`](skill-in-cli.md)).

The working group's own report is a caution: in early experiments models "often ignored available skills and tried to use tools directly" unless the server's instructions told them to read the skill first (Angie Jones, Agentic AI Foundation, 2026-06-18, https://aaif.io/blog/skills-over-mcp, read 2026-12-05).

## What would change this answer

- Codex ships the Skills extension or MCP prompts.
- Bob Shell supports MCP revision 2026-07-28, documents how it handles resources, or defers tool definitions.
- Claude Code's MCP skills leave beta and work in `claude -p`.

Each is worth a look in about three months.
