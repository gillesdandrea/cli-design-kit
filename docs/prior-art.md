# Prior art

What the web says about command lines that AI coding agents and people both drive, and where the convention stands on each disputed point. The convention is [`skills/design-cli/references/convention.md`](../skills/design-cli/references/convention.md); its "From" column cites the names used here.

The web was searched and read on 2026-12-05. [`sources/web-agent-clis.md`](sources/web-agent-clis.md) is the record: about 60 sources, each with its URL, its date and a tag saying whether the page was opened or only seen in a search result. Pages were read through a summarising fetch, so check a quoted phrase against the page before quoting it again.

## The sources worth reading

All read 2026-12-05.

| Source | What it gives |
|---|---|
| Vercel, "CLI Design Guidelines", https://vercel.com/design/cli.md | The most complete specification found. Mode resolved once in shared code; text unless `--json` is passed, also for agents and pipes; fixed JSON shapes with `next`; the error as one line on stderr with a stable `reason`; exit codes 0, 1, 2, 130; `--help --json`. |
| Trevin Chow, "10 Principles for Agent-Native CLIs", 2026-05-01, https://trevinsays.com/p/10-principles-for-agent-native-clis | The list cli-printing-press credits. One vocabulary across CLIs (`list` not `ls`, `--json` not `--format=json`), enforced in CI; three layers of self-description from one source. |
| Waldek Mastykarz (Microsoft), "Don't rewrite your CLI for agents", 2026-07-07, https://developer.microsoft.com/blog/dont-rewrite-your-cli-for-agents/ | A measurement: flat flags described by `--help` scored 5 of 5 on five models; one JSON payload as input cost 4 to 11 times more. |
| Justin Poehnelt (Google, `gws`), "You Need to Rewrite Your CLI for AI Agents", 2026-03-04, https://justin.poehnelt.com/posts/rewrite-your-cli-for-ai-agents.md | The opposite view: raw payloads, a `schema` command, field masks, more than 100 skills, input treated as hostile. |
| Mintlify, "We gave agents better instructions", 2026-11-10, https://www.mintlify.com/blog/mint-instructions | A measurement: an instructions command listed only in `--help` was never run; one pointer line in `AGENTS.md` got it run in 30 of 30 tests. |
| MemNexus, "What AI Agents Actually Do When They Use Your CLI", 2026-02-10, https://memnexus.ai/blog/2026-02-10-agent-help-testing-learnings | An observation on three agents: they read `--help` level by level and open extra guidance only when stuck. |
| flypod, "Your CLI's next user is an AI agent", 2026-11-26, https://dev.to/flypod/your-clis-next-user-is-an-ai-agent-design-for-it-24n6 | An error envelope whose `fix` is the literal next command; asking agents to install a skill produced none in 123 installs. |
| agent-browser, skills page, https://agent-browser.dev/skills | The clearest design for skills served by the binary: one installed stub, `skills list`, `skills get <name> --ref <file>`. |
| Agent Skills specification, https://agentskills.io/specification.md | The format: `name` and `description` required, body under 500 lines, reference files loaded on demand. It says nothing about skills shipped with a CLI. |
| agents.md issue 136, https://github.com/agentsmd/agents.md/issues/136 | The open proposal for an `AI_AGENT` variable. Not ratified. Claude Code sets it without documenting it; Codex and Gemini CLI set neither. |
| `anc` and the agentnative standard, https://anc.dev | Eight principles and a linter that checks a binary's behaviour. Tried on 2026-12-05: it takes no custom rules and differs from the convention on the JSON flag and on how a skill is delivered, so the kit keeps its own verifier. |
| Cloudflare, "Introducing cf", 2026-09-28, https://blog.cloudflare.com/cloudflare-cf-cli-launch/ | A number: agents were 48% of Wrangler use the week before the post. |
| clig.dev, https://clig.dev/ | Still the base every agent guide builds on. |
| Mario Zechner, "MCP vs CLI", 2025-08-15, https://mariozechner.at/posts/2025-08-15-mcp-vs-cli/ | 120 runs of one tool both ways: no difference that matters; the design of the tool matters more. |
| Scale Labs, "MCP vs. CLI", 2026-07-08, https://labs.scale.com/blog/mcp-vs-cli | 50 long tasks: success converges with current models; a CLI takes two to three times the turns; offered both, models use MCP. |
| Arize, "MCP vs. CLI Skills for agents", May 2026, https://arize.com/blog/mcp-vs-cli-skills-for-agents-what-our-eval-found-and-which-you-should-use/ | 500 trials: equal correctness; MCP six times the cost on tasks that compose; a short skill with opinions beat a long one. |
| Armin Ronacher, "Skills vs Dynamic MCP Loadouts", 2025-12-13, https://lucumr.pocoo.org/2025/12/13/skills-vs-mcp/ | Why he moved his MCP integrations to skills. |
| MCP Skills extension (SEP-2640), https://modelcontextprotocol.io/extensions/skills/overview | Skills as `skill://` resources. Final since 2026-09-13; consumed by Claude Code in beta; not by Codex or Bob. |

## What has broad support

Each of these is stated by many sources, and several by a measurement. The convention takes all of them.

1. stdout holds only the answer.
2. `--json` on every command that returns data, as a contract with a version.
3. No prompt without a terminal; fail and name the flag to pass.
4. An error has a stable code and the next command.
5. Exit 0 for success and 2 for a usage error.
6. `--dry-run` on changes, and commands that can be repeated.
7. Output bounded by default, with the way to get more in the output.
8. `--help` with examples at every level; it is what agents read first.
9. One vocabulary of verbs and flags across tools.
10. Instructions served by the binary, a thin stub installed, and one pointer line in `AGENTS.md` or a session hook.
11. No colour off a terminal or under `NO_COLOR`.
12. A wait has a timeout, or returns an id and a status command.

## What is disputed, and where the convention lands

| Dispute | Positions | The convention |
|---|---|---|
| What an agent gets by default | JSON when piped or when an agent is detected (Ramp, cli-printing-press, Supabase, Cloudflare); text unless asked (Vercel); markdown (Garbas) | text unless `--json` (C2) |
| Detecting an agent | change behaviour (Vercel, Supabase, Bun); keep it cosmetic or do not (issue 136, AgentPatterns) | no detection (F7) |
| Success and error in one envelope on stdout, or the error on stderr | one envelope (tumf, flypod, Ramp); stderr (Vercel) | stderr (D2) |
| Exit codes above 2 | every table differs; 3 is auth, not found or validation depending on the tool | 3 for not found, the rest per brick (D3) |
| Is `--help` enough | yes (Willison, Playwright, Claude Code's documentation); no, add a schema command (Poehnelt, Algolia, Chow) | help first (E), a contract command as an option (G6) |
| Installed copy, text from the binary, or live documentation | copies drift; a stub needs a shell command; refreshing writes into the user's directories; live documentation needs the network | a stub (`skill-in-cli.md`) |
| Flags or a JSON payload as input | payloads (Poehnelt); flags, measured (Mastykarz) | flags (B5) |

## Names that turned out wrong or changed

- `~/.codex/skills` is not a documented Codex directory; it is `~/.agents/skills`.
- `primer.style/cli`, GitHub's CLI design guidelines, now leads to a page that does not exist.
- `gh skill` exists (preview since April 2026) and is an installer for other people's skills; `gh` ships none for itself.
- `uv` and `jj` have no skill in the binary. Astral ships a separate plugin repository.
- No standard `llms` command for CLIs was found.
- `gws mcp`, described in March 2026, is gone from the README.
