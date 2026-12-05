# Web sources: CLIs driven by AI coding agents and by humans

Research date: 2026-12-05. Every source below was read or searched on that date.

Markers:

- **[fetched]**: the page was opened and read today.
- **[search snippet]**: only a search-result summary was seen.
- **[recalled]**: from memory, not verified today.
- **[observed]**: checked directly in the shell this research ran in (one item, section 2.4).

Fetched pages were read through a summarising fetch tool, so quoted phrases are short and should be re-checked against the page before being cited verbatim elsewhere.

## 1. General CLI guidelines still used as reference

**Command Line Interface Guidelines (clig.dev)** — Aanand Prasad, Ben Firshman, Carl Tashian, Eva Parish (authors [recalled]; no date on page). https://clig.dev/ — read 2026-12-05 **[fetched]**
- Primary output on stdout, messages and errors on stderr; zero on success, non-zero mapped to the main failure modes.
- `--json` for JSON, `--plain` for one-record-per-line; TTY detection decides whether a human is reading; human output may change, scripts should use `--json`/`--plain`.
- Prompt only when stdin is a TTY; `--no-input` disables prompts and a missing value then fails naming the flag to pass. Every prompted value also has a flag.
- Dangerous actions: `--force` in scripts, `-n/--dry-run` to preview, typed confirmation (`--confirm="name"`) for severe ones.
- Colour off when not a TTY, when `NO_COLOR` is set, when `TERM=dumb`, or with `--no-color`. Pager only on an interactive terminal.
- Standard names: `--all`, `--debug`, `--force`, `--help`, `--dry-run`, `--output`, `--quiet`, `--json`, `--no-input`, `--version`. Precedence: flags > env > project config > user config > system config.
- Errors rewritten for humans with the next step; suggest a correction but do not run it silently. Help leads with examples.
- Robustness: validate early, print something within about 100 ms, configurable timeouts, idempotent and recoverable operations.

**12 Factor CLI Apps** — Jeff Dickey, 2018 [recalled date]. https://medium.com/@jdxcode/12-factor-cli-apps-dd3c227a0e46 — read 2026-12-05 **[search snippet]** (the page returned HTTP 403)
- Snippets confirm factor 1 (in-CLI and online help is essential) and factor 2 (prefer flags to args). The remaining factors (version, streams, errors, tables, speed, XDG, env vars) are **[recalled]**.

**NO_COLOR** — informal standard. https://no-color.org/ — read 2026-12-05 **[fetched]**
- Colour is suppressed when `NO_COLOR` is "present and not an empty string (regardless of its value)".
- User config files and per-invocation flags override the variable. The page does not define `FORCE_COLOR` or `CLICOLOR`.

**sysexits(3)** — FreeBSD manual. https://man.freebsd.org/cgi/man.cgi?query=sysexits — read 2026-12-05 **[fetched]**
- Codes 64–78 (`EX_USAGE` 64, `EX_DATAERR` 65, `EX_NOINPUT` 66, `EX_UNAVAILABLE` 69, `EX_SOFTWARE` 70, `EX_TEMPFAIL` 75, `EX_NOPERM` 77, `EX_CONFIG` 78).
- The page says the interface "has been deprecated", is "not portable", and that picking a value "is often ambiguous". None of the agent-era guides in section 2 uses these numbers.

**Heroku CLI Style Guide** — Heroku, last updated 2025-01-31. https://devcenter.heroku.com/articles/cli-style-guide — read 2026-12-05 **[fetched]**
- `topic:command` naming, plural-noun topics, verb commands; the topic root lists (never a `*:list` command).
- "Flags are preferred to args." Every prompt can be bypassed by flags.
- stdout for output, stderr for warnings, errors and progress. "for humans before machines", with `--json` and/or `--terse` where valuable.
- Human output should be "grep-parseable"; adding output is fine, changing existing output breaks scripts.

**GitHub CLI: formatting help** — GitHub. https://cli.github.com/manual/gh_help_formatting — read 2026-12-05 **[fetched]**
- `--json` takes a comma-separated field list; passing `--json` with no fields lists the available field names. `--jq` (no `jq` binary needed) and `--template` (Go templates) both require `--json`.
- This is the main prior art for field selection as part of the JSON flag itself.

**GitHub CLI design guidelines (Primer)** — GitHub. https://primer.style/cli → redirects to https://github.com/primer/cli/ (404 today) — read 2026-12-05 **[search snippet]**
- The canonical URL no longer serves the guidelines. Snippets (primer.style/native/cli/foundations, GitHub blog "Scripting with GitHub CLI") say: machine output has no colour or styling, state is written out and not implied by colour, and piped `gh` output is tab-delimited, untruncated and free of escape sequences.

**Rust CLI book: Communicating with machines** — rust-cli WG. https://rust-cli.github.io/book/in-depth/machine-communication.html — read 2026-12-05 **[fetched]**
- Use `IsTerminal` to choose between decorated and plain output. Recommends a `--json` flag and line-delimited JSON, one document per message with a `type` field (ripgrep `--json` as the model).
- `-` means stdin; when stdin is a terminal but piped input is expected, print help and exit 2.

**clap behaviour** — clap-rs docs and changelog. https://docs.rs/clap/latest/clap/error/struct.Error.html — read 2026-12-05 **[search snippet]**
- Usage errors exit 2 and go to stderr; help and version exit 0. Typo suggestions are the optional `suggestions` feature; since 4.3.1 they are phrased as a `tip:` line, not "did you mean".
- Colour auto-detection and `NO_COLOR` handling in clap were not confirmed today (**[recalled]**: clap uses `anstream`, which honours `NO_COLOR` and `CLICOLOR_FORCE`).

**GNU and POSIX conventions** — **[recalled]**, not fetched: `--help` and `--version` on every program, long options with `--`, `--` ends option parsing, `-` is stdin/stdout.

## 2. Guidelines written for agent-driven CLIs (2025–2026)

### 2.1 Design guidelines from vendors that run a large CLI

**CLI Design Guidelines** — Vercel, undated, about 140 KB (the most complete single specification found). https://vercel.com/design/cli.md — read 2026-12-05 **[fetched]** (both halves)
- Four independent settings, each resolved once in shared code: interaction, format, presentation, consent. Commands never check `isTTY`, `CI` or agent variables themselves; a lint bans it.
- A detected agent (by its harness's env vars) runs non-interactively but "still gets human output unless it passes `--json`". Piping stdout "changes no mode": it only drops colour and animation.
- JSON: exactly one document on stdout; fixed shapes for read (`{project}`), list (`{projects, pagination:{next}}`), mutation (`outcome`), bulk (`results`, `summary`); optional `warnings` and `next` (each `next` entry has `command`, `argv`, optional `when`); `--fields` for selection; JSONL streams with a `type` field and a final `summary` line.
- Errors under `--json`: nothing on stdout, one single-line document on stderr with `status` (`action_required` or `error`), stable snake_case `reason`, `message`, `next`, `userActionRequired`, `retryable`, `retryAfter`. Human errors carry at most two recovery commands; "try again" alone is not accepted. All local input is validated before any request and every problem is reported at once.
- Exit codes: 0 success (including no-op and empty result), 1 operational failure, 2 usage or missing input, 130 cancelled, 128+n signal.
- Consent: destructive changes need `--yes` when non-interactive; severe ones also need the target in argv and an explicit team; `--yes` never supplies data. Agents "must not add `--yes`" without human approval. `confirmation_required` returns a preview and an `--effects-digest` guard.
- Discovery: `--help --json` per command, `help --all --json`, offline `help search <query>`; help needs no auth or network; 1–3 verified examples per command.
- Pagination: `--limit` is the total wanted, `--next` an opaque cursor, human output prints a `Next page:` command. Long-running: `--wait` with `--timeout`, `--no-wait` reports accepted with an id and a status command.

**Agents can now find Vercel CLI commands by describing the task** — Vercel changelog, 2026-11-19. https://vercel.com/changelog/agents-can-now-find-vercel-cli-commands-by-describing-the-task — read 2026-12-05 **[fetched]**
- `vercel help search "<task>"` returns matching commands, tolerant of synonyms and typos; `--with-help` appends the first result's help; `--json` for structured results. The CLI ships a skill that tells agents to start with this search.

**Introducing cf: the agentic CLI for the entire Cloudflare API** — Matt "TK" Taylor, Cloudflare, 2026-09-28. https://blog.cloudflare.com/cloudflare-cf-cli-launch/ — read 2026-12-05 **[fetched]**
- Agents were about a quarter of Wrangler use in March 2026 and 48% the week before the post; they use almost twice as many distinct commands per day as humans.
- `cf` is generated from OpenAPI schemas (280 Wrangler command paths become 3,000+ operations). Output is JSON by default, pretty for humans and condensed for agents; tables were dropped.
- `cf cli search` finds commands from a natural-language task, and the first `--help` tells agents about it. New projects get an `AGENTS.md`.

**You Need to Rewrite Your CLI for AI Agents** — Justin Poehnelt (Google DevRel, author of `gws`), 2026-03-04. https://justin.poehnelt.com/posts/rewrite-your-cli-for-ai-agents.md — read 2026-12-05 **[fetched]**
- Human DX optimises for discoverability and forgiveness; agent DX for predictability and defence in depth.
- Raw API payloads (`--json`, `--params`) alongside convenience flags; `gws schema <method>` for runtime introspection; field masks to protect the context window; `--page-all` emitting NDJSON; `--dry-run` for every mutation.
- Treat agent input as adversarial: reject control characters, path traversal, `?#%` in resource names; sandbox output paths. Optional response sanitising against prompt injection.
- Ship 100+ `SKILL.md` files (one per API plus workflows) and context files (`AGENTS.md`, `CONTEXT.md`) because agents will not infer rules such as "always use a field mask".
- The post describes `gws mcp`; the repository README read today no longer mentions an `mcp` command.

**googleworkspace/cli README** — Google (labelled not officially supported). https://raw.githubusercontent.com/googleworkspace/cli/main/README.md — read 2026-12-05 **[fetched]**
- All output is JSON. Exit codes: 0 success, 1 API error, 2 auth, 3 validation, 4 discovery, 5 internal. `--page-all` with `--page-limit` (default 10). Credentials through `GOOGLE_WORKSPACE_CLI_*` variables.

**We rewrote the Algolia CLI for AI agents** — Chuck Meyer, Algolia, 2026-05-07 (CLI v1.8.1). https://www.algolia.com/blog/engineering/we-rewrote-the-algolia-cli-for-ai-agents — read 2026-12-05 **[fetched]**
- Added `--output json|ndjson`, `--dry-run` on mutations (local validation, no API call), control-character rejection, and `algolia describe` / `algolia schema` returning the command tree as JSON with `schemaVersion: "v1"`. An `AGENTS.md` at the repo root. Field masks were still on the roadmap.

**Supabase CLI v2.106.0** — Supabase, 2026-06-11. https://newreleases.io/project/github/supabase/cli/release/v2.106.0 — read 2026-12-05 **[fetched]**
- When a coding-agent environment is detected, or with `--agent yes`, commands default to JSON unless another output mode, help or version was requested; `--agent no` keeps text. The variables checked are not listed.

**ramp-cli README** — Ramp. https://github.com/ramp-public/ramp-cli — read 2026-12-05 **[fetched]**
- `--agent` (JSON, the default when piped) and `--human` (tables, the default on a terminal); `--no-input`; `--quiet`. Skills are covered in section 4.

**Making your CLI agent-friendly** — Speakeasy, 2026-02-05. https://www.speakeasy.com/blog/engineering-agent-friendly-cli — read 2026-12-05 **[fetched]**
- `--non-interactive`, `--skip-interactive`, `--quiet --output json`; a `speakeasy agent` subcommand bundles documentation for offline, progressive reading; skills via `npx skills add speakeasy-api/skills`. Focused short skills beat one comprehensive skill (no numbers given).

**Giving AI agents design system context from the terminal** — Narasimhan, Hall, Abrahamian, Atlassian, 2026-09-16. https://www.atlassian.com/blog/ai-at-work/giving-ai-agents-design-system-context-from-the-terminal-what-we-learned-building-a-cli — read 2026-12-05 **[fetched]**
- CLI, MCP server and skill share handlers and generated content. Against their MCP baseline the CLI gave 8% faster tasks (352 s to 325 s) and 8% fewer tokens (218k to 201k).
- `npx` start-up cost over 15 s per call in their monorepo; a pre-installed binary removed about 95% of it. A `batch` command halved overhead again. Search output includes follow-up commands. "Read agent transcripts."

### 2.2 Principle lists and checklists

**10 Principles for Agent-Native CLIs** — Trevin Chow, 2026-05-01. https://trevinsays.com/p/10-principles-for-agent-native-clis — read 2026-12-05 **[fetched]**
- Table stakes: non-interactive by default (`--no-input`, `--yes`, `--force`); `--json` everywhere with a documented exit-code taxonomy; errors that enumerate valid values and show the correct invocation; safe retries (`--dry-run`, idempotency keys, ids in every mutation response); bounded responses (`--limit`, `--cursor`, a `truncated` flag with a narrowing hint).
- Compounding: one vocabulary across CLIs (`get` not `info`, `list` not `ls`, `--json` not `--format=json`) enforced in CI; three-layer introspection (`--help`, `<cli> agent-context` returning versioned JSON, and a `SKILL.md` located by `<cli> skill-path`), all generated from one source; `--wait` plus a local job ledger; profiles; `--deliver` and a `feedback` command.

**Hacker News: Principles for agent-native CLIs** — about May 2026, 112 points, 50 comments. https://news.ycombinator.com/item?id=48052333 — read 2026-12-05 **[fetched]**
- Disputes: JSON versus plain text for small outputs; `--force` versus `--yes`, and dry-run by default with `--commit`; whether "for agents" is anything more than good CLI design. One commenter proposes a `skill` command emitting a SKILL.md; another ships an `mcp` subcommand over the same core.

**cli-printing-press** — Matt Van Horn. https://cdn.jsdelivr.net/gh/mvanhorn/cli-printing-press@main/README.md — read 2026-12-05 **[fetched]**
- Exists. It generates a Go CLI, a Claude Code skill and an MCP server per API. Its "agent-native" rules are credited to Trevin Chow's post and to Ramp's CLI.
- Every command gets `--json`, `--select`, `--compact`, `--dry-run`, `--stdin`, `--quiet`, `--yes`, `--no-input`, `--no-color`; JSON automatically when piped; `--compact` claimed to cut tokens 60–80%.
- Typed exit codes: 0, 2 usage, 3 not found, 4 auth, 5 API, 7 rate limited. Bounded lists end with a hint on how to narrow.

**agentnative standard and `anc` linter** — Brett Davies, page modified 2026-11-29. https://anc.dev — read 2026-12-05 **[fetched]**
- Eight principles: non-interactive by default; structured output; progressive help; fail fast with actionable errors; safe retries (`--dry-run` on writes); composable structure (SIGPIPE, TTY detection, stdin); bounded responses (`--quiet`); discoverable through a skill bundle (`AGENTS.md` or `SKILL.md`).
- `anc` (Rust crate `agentnative`) runs behavioural checks against a binary (`--help`, `--version`, `--output json`, SIGPIPE, `NO_COLOR`, SIGTERM, exit codes) plus source checks, scored MUST/SHOULD/MAY. Directly usable on clap CLIs. Crate details are **[search snippet]**.

**Agent-First CLI: 16 principles** — @wlami, CC BY 4.0, undated. https://agentfirstcli.github.io/ — read 2026-12-05 **[fetched]**
- Adds to the usual list: deterministic ordering, progress as discrete events, partial-failure output, a faithful dry run, graceful cancellation, stable flags, capability negotiation, machine-readable help, and signalling danger.

**AXI: Agent eXperience Interface** — Kun Chen, undated. https://cdn.jsdelivr.net/gh/kunchenguid/axi@main/README.md — read 2026-12-05 **[fetched]**
- Ten principles with the token budget as the first constraint: TOON output (claimed about 40% fewer tokens than JSON), 3–4 fields per list item by default, truncation with a size hint and a full-output flag, pre-computed counts, explicit empty states, structured errors, next-step suggestions, live content (not help) when run with no arguments.
- Self-reported benchmark, Claude Sonnet 4.6: `gh-axi` 100% success at $0.050 and 3 turns per task; plain `gh` 86% at $0.054; GitHub MCP 87% at $0.148 and 6 turns (425 runs). Not independently replicated.

**AI Agents Are Your New Users: A 2026 CLI Checklist** — Rok Garbas, 2026-02-22. https://garbas.si/posts/ai-agents-are-your-new-users-cli/ — read 2026-12-05 **[fetched]**
- Argues for markdown as the non-TTY default because agents read text; `--json` is for programs. TTY detection is the main signal ("catches all of them plus every pipe and script").
- Exit 0/1/2; errors with a "What to do next" section; non-TTY without `--yes` errors out and never hangs; follow flag names common in the wild because models are trained on them; put the full command schema in a skill or behind `--schema`.

**Agentic CLI Design: 7 Principles** — tumf, 2026-02-06. https://dev.to/tumf/agentic-cli-design-7-principles-for-designing-cli-as-a-protocol-for-ai-agents-2c10 — read 2026-12-05 **[fetched]**
- Envelope `{"ok", "type", "schemaVersion", "data" | "error":{code, message, retryAfterMs}}`. Exit 0, 2 usage, 3 auth, 4 retry recommended.
- `--if-exists skip|update|error`, `--client-request-id`, `--fields`/`--select`, `--output ndjson`, and `tool commands --json`, `tool schema --command <name>`, `tool help <cmd> --json`.

**Writing CLI Tools That AI Agents Actually Want to Use** — Ugo Enyioha, Feb 27 (year not shown, 2026 by context). https://dev.to/uenyioha/writing-cli-tools-that-ai-agents-actually-want-to-use-39no — read 2026-12-05 **[fetched]**
- Eight rules: `--json` with flat objects and ISO 8601 times; exit 0/1/2/3 not found/4 permission/5 conflict; declarative verbs (`ensure`, `apply`) or `--if-not-exists`; `--quiet` printing bare values; structured `--dry-run`; errors with a code, the echoed input, a `suggestion`, and transient versus permanent; noun-verb grammar.

**Your CLI's next user is an AI agent. Design for it.** — flypod, 2026-11-26 (edited 2026-12-04). https://dev.to/flypod/your-clis-next-user-is-an-ai-agent-design-for-it-24n6 — read 2026-12-05 **[fetched]**
- `--json` means one JSON line on stdout even on a crash; envelope `{"ok":false,"code","error","fix"}` where `fix` is the literal next command; tests run every verb with a mistyped flag.
- Exit 0, 1 actionable, 2 bad command line, 3 auth, 4 retryable. Warnings on a successful run start by confirming success so the agent does not rerun. A refused credential fails; it never falls back to anonymous.
- A note asking agents to get a skill installed reached 123 installs and produced zero installed skills in five days; it was removed.

**Agent-first CLIs are about reducing turns, not JSON** — Keyboards Down, Mar 12 (year not shown). https://dev.to/keyboards_down/agent-first-clis-are-about-reducing-turns-not-json-3ahi — read 2026-12-05 **[fetched]**
- Errors with generated next steps and `retryable`; mutation receipts with an `undo_command`; dry runs reporting `reversible`; batch input from stdin; a `--capabilities` JSON index; idempotency keys. No measurements.

**Keep the Terminal Relevant: Patterns for AI Agent Driven CLIs** — Sriram Madapusi Vasudevan, InfoQ, 2025-08-08. https://www.infoq.com/articles/ai-agent-cli — read 2026-12-05 **[fetched]**
- Every human convenience needs an escape hatch (the AWS CLI v2 pager change broke headless jobs). Output formats are API contracts: schema them, validate in CI, version them. Exit 0, 1–2 user errors, 3–125 application errors. Recommends exposing the CLI through MCP as well, and handling SIGTERM cleanly.

### 2.3 Practitioner posts

**Showboat and Rodney** — Simon Willison, 2026-02-10. https://simonwillison.net/2026/feb/10/showboat-and-rodney/ — read 2026-12-05 **[fetched]**
- `--help` is written to give a coding agent "everything it needs to know"; the prompt is simply "Run `uvx showboat --help`" and then use it. He says the help text "acts a bit like a Skill".

**Agentic Coding Recommendations** — Armin Ronacher, 2025-06-12. https://lucumr.pocoo.org/2025/6/12/agentic-coding/ — read 2026-12-05 **[fetched]**
- Tools must be fast, quiet, and must explain misuse so the agent keeps moving; hangs are worse than crashes; guard against repeated invocation (a dev server that refuses to start twice). He rarely uses MCP when a shell command exists.

**MCP vs CLI: Benchmarking Tools for Coding Agents** — Mario Zechner, 2025-08-15. https://mariozechner.at/posts/2025-08-15-mcp-vs-cli/ — read 2026-12-05 **[fetched]**
- 120 runs: the same tool as MCP and as CLI both reached 100% success; MCP was about 23% faster and 2.5% cheaper. Conclusion: tool design matters more than protocol; plain terse text, selectable output and example-driven descriptions; if users have a shell, "just make a good CLI".

**Peekaboo 2.0: Free the CLI from its MCP shackles** — Peter Steinberger, mid-2025 (no byline date). https://steipete.me/posts/2025/peekaboo-2-freeing-the-cli-from-its-mcp-shackles — read 2026-12-05 **[fetched]**
- "most MCPs are actually better if they're just CLIs": loaded on demand, composable. Agents learn of the tool from one line in the project instruction file, then read `--help`.

**Best practices for Claude Code** — Anthropic. https://code.claude.com/docs/en/best-practices.md — read 2026-12-05 **[fetched]**
- If a system has a CLI, "that's usually the easiest way in"; for an unfamiliar CLI, "pointing it at `--help` is enough". Procedures belong in skills, which cost context only when used.

**Writing effective tools for AI agents** — Ken A. and colleagues, Anthropic, 2025-09-11. https://www.anthropic.com/engineering/writing-tools-for-agents — read 2026-12-05 **[fetched]**
- Written for MCP tools but transferable: return high-signal fields and names over opaque ids; a concise/detailed switch (72 versus 206 tokens in the example); pagination, filtering and truncation with defaults (Claude Code caps a tool response at 25,000 tokens); truncation messages steer toward narrower queries; errors give actionable guidance; unambiguous parameter names.

**Code execution with MCP** — Adam Jones, Conor Kelly, Anthropic, 2025-11-04. https://www.anthropic.com/engineering/code-execution-with-mcp — read 2026-12-05 **[fetched]**
- Loading every tool definition up front is the cost; progressive disclosure and filtering data outside the model cut one workflow from 150,000 to 2,000 tokens. Supports small on-demand help and pipeable output.

**Thorsten Ball / Amp, Geoffrey Huntley** — no dedicated post on CLI design was found. A Simon Willison link post (2025-08-22, https://www.simonwillison.net/2025/Aug/22/too-many-mcps) reports Huntley's point on the token cost of MCP tool definitions and the value of existing CLIs. **[search snippet]**

### 2.4 Detecting that an agent is the caller

**Proposal: Standardize AI_AGENT for agent runtime detection** — ianlet, agentsmd/agents.md issue #136, opened 2026-01-08, rewritten 2026-10-02, still open, last comment 2026-11-20, no maintainer reply. https://github.com/agentsmd/agents.md/issues/136 — read 2026-12-05 **[fetched]**
- Started as `AGENT=<name>` (modelled on `CI=true`), now `AI_AGENT`, with `AGENT` kept as a legacy fallback. Value matches `^[A-Za-z0-9_-]{1,64}$` and starts with the agent's slug; the outermost agent wins.
- Consumers treat any non-empty value except `0/false/no/off` as "under an agent" and "must not" use it for authorisation or to skip confirmations.
- Said to set `AI_AGENT`: Claude Code (`claude-code_<version>_agent`), VS Code Copilot, pi, Crush, OpenCode, Hermes, OpenHands. `AGENT` only: Goose (`AGENT=goose`), Kilo Code (`AGENT=1`). Neither: Gemini CLI, Cursor, Cline, Devin; Codex CLI requested but unconfirmed.
- Objections: `AGENT` is shorter and parallels `CI`; `CI=true` conflates non-interactive with minimal output while agents often need more detail; Bun reads only `AGENT=1`, so `AGENT=goose` is not detected.

**Claude Code environment variables** — Anthropic. https://code.claude.com/docs/en/env-vars.md — read 2026-12-05 **[fetched]**
- `CLAUDECODE=1` is set in every subprocess Claude Code spawns (Bash, hooks, status line, stdio MCP servers); `CLAUDE_CODE_CHILD_SESSION=1` only for tool calls and hooks (v2.1.172+). `AI_AGENT` does not appear in the page.
- **[observed]** in a Claude Code 2.1.337 Bash tool call today: `AI_AGENT=claude-code_2-1-337_agent`, `CLAUDECODE=1`, `CLAUDE_CODE_CHILD_SESSION=1`, `CLAUDE_CODE_ENTRYPOINT=cli`, `AGENT` unset, `NO_COLOR` and `CI` unset, `TERM=xterm-256color`, stdin and stdout not TTYs. So `AI_AGENT` is set but undocumented.

**is-ai-agent** — sdairs (Rust crate and binary). https://github.com/sdairs/is-ai-agent — read 2026-12-05 **[fetched]**
- The fullest table found: about 35 agents. Order: `AI_AGENT`, legacy `AGENT`, tool-specific variables (`CLAUDECODE`, `CODEX_THREAD_ID`/`CODEX_SANDBOX`/`CODEX_SANDBOX_NETWORK_DISABLED`/`CODEX_CI`, `GEMINI_CLI`, `CURSOR_AGENT`, `OPENCODE`, `COPILOT_AGENT_SESSION_ID`, `AMP_CURRENT_THREAD_ID`, `PI_CODING_AGENT`, `GOOSE_TERMINAL`, …), then filesystem signals. Usable as a dependency in a Rust CLI.

**@vercel/detect-agent** — Vercel. https://github.com/vercel/vercel/tree/main/packages/detect-agent — read 2026-12-05 **[fetched]**
- TypeScript equivalent returning `{isAgent, agent.name}`. The README promotes `AI_AGENT` "as a universal environment variable standard", with lowercase hyphenated names and an optional `@version`.

**Agent-Aware CLI Behavior via Environment Variable** — AgentPatterns.ai, reviewed 2026-06-03. https://agentpatterns.ai/tool-engineering/agent-aware-cli-via-env-var/ — read 2026-12-05 **[fetched]**
- Reports that VS Code 1.121 (May 2026) sets `VSCODE_AGENT` on agent-run terminal commands (not checked against the release notes today).
- Cautions: `sudo`, `docker run` and `ssh` strip the variable; anyone can set it, so it is a hint and never a permission gate; keep the agent branch to cosmetic changes (pager, colour, progress); names have not converged.

**Bun test: AI-friendly output** — Bun docs. https://bun.com/docs/test — read 2026-12-05 **[fetched]**
- With `CLAUDECODE=1`, `REPL_ID=1` or `AGENT=1`, `bun test` hides passing, skipped and todo lines, keeps full failure detail and the summary.

**Psalm PR #11812** — https://github.com/vimeo/psalm/pull/11812 — read 2026-12-05 **[search snippet]**: quieter output under an agent, checking `CLAUDECODE`, `CODEX_SANDBOX`, `CODEX_THREAD_ID`, `GEMINI_CLI`, and `AGENT=goose` by value.

### 2.5 "llms.txt" for CLIs

No convention for an `llms` subcommand or `--llms` flag was found. The nearest equivalents are the per-tool commands in section 4 and Vercel's `vercel docs search` / `vercel docs inspect <page>`, which print documentation as markdown (https://vercel.com/docs/cli/agent.md, **[fetched]**).

## 3. Concrete practices and the evidence for them

Sources are named by author or product; URLs are in sections 1, 2 and 4.

**Structured output.** `--json` on every data-returning command is in every list read (clig.dev, Chow, anc, tumf, Enyioha, flypod, Vercel, Algolia, InfoQ). Variants:
- Envelope or bare: `{ok, type, schemaVersion, data|error}` (tumf), `{ok, code, error, fix}` (flypod), `data` wrapper (Ramp); Vercel uses noun-keyed documents with no `ok` field and puts errors on stderr.
- NDJSON for streams and pages: Rust CLI book, gws `--page-all`, Algolia `--output ndjson`, Vercel JSONL with `type` and a `summary` line.
- Field selection: `gh --json f1,f2`, Vercel `--fields`, printing-press `--select` and `--compact`, tumf `--fields/--select`, gws field masks.
- Stability: treat output as a contract, additive changes only, a `schemaVersion` (InfoQ, Garbas, tumf, Algolia, Heroku).
- Evidence on format is thin and conflicting: AXI claims about 40% token saving for TOON (self-reported); an HN commenter reports a TOON-like format doing worse; Anthropic's concise mode was 72 versus 206 tokens.

**Terse by default, bounded output.** Chow (`--limit`, `truncated` plus hint), anc P7, AXI (3–4 fields, truncation with size hint), printing-press ("Showing N results. To narrow: …"), Anthropic (25,000-token cap; truncation message should steer), Bun (hide passing tests), Zechner (last N lines, "since last call"). Vercel clamps an over-large `--limit` with a `limit_clamped` warning.

**Errors that say what to do next.** Stable machine code plus human message plus literal next command: flypod `fix`, Vercel `reason` and `next`, Enyioha `suggestion`, Keyboards Down. Enumerate valid values (Chow). Name the nearest valid flag (flypod, clap `tip:`). Mark retryable (Vercel, tumf, Enyioha). Validate everything before side effects (Chow, Vercel, clig.dev, Poehnelt). Ronacher gives the reason: the agent must be able to keep moving. Mintlify measured false claims dropping from 0.69 to 0.02 per run once agents read current instructions.

**Exit codes.** Universal: 0 success, non-zero failure, 2 for usage (clap, Vercel, Garbas, tumf, Enyioha, flypod, printing-press). Beyond that every table differs:

| Source | 1 | 2 | 3 | 4 | 5 | other |
|---|---|---|---|---|---|---|
| Vercel | operational | usage / missing input | | | | 130, 128+n |
| flypod | actionable | usage | auth | retryable | | |
| tumf | | usage | auth | retry | | |
| Enyioha | general | usage | not found | permission | conflict | |
| printing-press | | usage | not found | auth | API | 7 rate limited |
| gws | API error | auth | validation | discovery | internal | |

**Non-interactive behaviour.** Never prompt without a TTY; fail naming the missing flag (clig.dev, Garbas, Vercel `action_required`, Chow). `--no-input` (clig.dev, Chow, Ramp, printing-press) or `--non-interactive` (Vercel, Speakeasy, tumf). `--yes` for confirmations. MemNexus saw an agent hang on a prompt; InfoQ recalls the AWS pager incident.

**Idempotency and `--dry-run`.** `--dry-run` on mutations: clig.dev, Chow, anc (MUST), Poehnelt, Algolia, Vercel ("only with a real preview"), Agent-First ("faithful"). Idempotent creates returning the existing resource, idempotency keys, `--if-exists`: Chow, tumf, Enyioha, Keyboards Down. Vercel adds an effects digest so a confirmed rerun fails if the plan changed.

**Pagination and pointers to more.** `--limit` plus an opaque cursor, and print the next command: Vercel (`Next page:`), Chow, tumf, gws `--page-limit`. Atlassian and AXI add follow-up commands to ordinary output.

**Deterministic output.** Agent-First (ordering), Vercel (empty list is `[]`, absent is `null`, compact JSON off-TTY), flypod (one line even on crash). No measurements found.

**Help that works as documentation.** Examples in `--help`, required flags marked, subcommand help: clig.dev, Willison, Enyioha, Garbas, Vercel (1–3 verified examples, offline, no auth), Claude Code docs. Mastykarz measured that flat flags described by `--help` scored 5/5 on five models while a single JSON payload cost 4–11 times more and failed on weaker models. MemNexus: agents drill down `--help` per subcommand; put disambiguation ("see also") in the descriptions.

**Self-describing commands.** `--help --json` and `help --all --json` (Vercel); `describe`/`schema` (Algolia, gws); `commands --json`, `schema --command` (tumf); `agent-context` (Chow); `--capabilities` (Keyboards Down); natural-language `help search` (Vercel, Cloudflare `cf cli search`). No two tools use the same name.

**`doctor` commands.** Only printing-press scores a "Doctor" dimension and has `auth doctor`. None of the other guides require one; support is weak.

**Long-running commands.** `--wait` with `--timeout`, `--no-wait` returning an id and a status command, never claiming completion (Vercel, Chow, Enyioha); progress on stderr or as discrete events (clig.dev, Heroku, Agent-First); clean SIGTERM (InfoQ, anc).

**Start-up time.** Atlassian measured `npx` at over 15 s per call; Ronacher asks for fast tools. Relevant to bun-based CLIs: ship a compiled binary.

## 4. CLIs that ship their own agent instructions

| Tool | Command | What is served | Installs or prints | Versioning against the binary | Several skills or topics |
|---|---|---|---|---|---|
| beads `bd` | `bd prime`; `bd setup <recipe>` | `prime`: markdown workflow reference, about 1–2k tokens, plus stored memories; `--hook-json` wraps it for SessionStart hooks | `prime` prints. `setup` writes per agent: Claude hook + `CLAUDE.md` section; Codex `.agents/skills/beads/` + `AGENTS.md` section + hooks; Cursor rules + skill + hooks; 15 or so recipes | Managed sections carry `v:`, `profile:`, `hash:` in the begin marker; `--check` reports `missing/stale/current`; `prime` output always comes from the binary | One reference; `minimal` and `full` profiles; `--memories-only` |
| Rex `rex` | `rex skill setup`, `rex skill show` | A thin skill that calls `rex skill show` at run time | `setup` installs to `~/.claude/skills/rex` or `~/.agents/skills/rex` (Codex, OpenCode, Pi) plus a start-up hook where supported; `--project`, `--dry-run`. `show` prints | Stub is stable; content is read from the installed binary, so an upgrade updates it | One skill |
| agent-browser | `agent-browser skills list`, `skills get <name> [--full] [--ref <ref>]`, `skills path` | Skill content with references and templates; `--json` on all | `npx skills add vercel-labs/agent-browser` installs one discovery stub; content is printed by the CLI | Stated goal: solve "the version drift problem"; the CLI serves content matching its own version | Yes: `core` plus about ten named skills; `--ref` loads one reference, `--all` everything |
| herdr | `herdr --skill` | The bundled SKILL.md | Prints; install with `npx skills add herdrdev/herdr --skill herdr -g` (a copy) | Printed text matches the binary; the installed copy must be reinstalled | One skill |
| Playwright CLI | `playwright-cli install --skills[=agents] [-g]` | SKILL.md plus reference guides | Copies into `.claude/skills/playwright-cli` or `.agents/skills/playwright-cli` (or home with `-g`) | Not addressed; the docs say it also works from `--help` alone | One skill with references |
| Ramp `ramp` | `ramp skills`, `ramp skills install <name> --target DIR` | Bundled skills with scripts, templates, references | Installs into `~/.claude/skills`, `~/.agents/skills`, `~/.config/opencode/skills`, `~/.pi/agent/skills` | `ramp update` and a background sync replace shipped files with the current version; an install receipt marks ownership, user files are untouched; opt-out flag and env var | Several named skills |
| Google `gws` | none at run time (`gws generate-skills` is a regeneration fallback named in the skills) | 100+ SKILL.md in the repo (`skills/gws-drive`, shared `gws-shared`, recipes) | `npx skills add https://github.com/googleworkspace/cli` or one path; Gemini extension | Skills carry a `version` in metadata; generated from the same Discovery data | One per API plus workflows; a shared base skill |
| worktrunk `wt` | `wt config plugins claude install`, `… codex install` | Claude Code and Codex plugins: `/worktrunk` skill, hooks, status line | The binary drives the agent's plugin manager against the `max-sixty/worktrunk` marketplace | Not documented; the plugin updates through the marketplace | Two skills; Codex split into a skills plugin and a hooks plugin so skill updates do not re-prompt for hook approval |
| Vercel CLI | `vercel agent init`; `vercel skills [query]`; `vercel docs search/inspect` | An `AGENTS.md` section between markers (`CLAUDE.md` under Claude Code); a bundled skill pointing at `help search` | Writes or updates only the marked section; `--yes` required when non-interactive | Section re-applied in place | Docs pages on demand |
| Mintlify `mint` | `mint instructions [topic]` | Task guidance, 10 topics and 10 subtopics, each a docs page fetched live | Prints | Content updates without a CLI release; chosen because "People rarely reinstall plugins" | Topics with a "start here" overview |
| Speakeasy | `speakeasy agent …` | Bundled docs for offline progressive reading | Prints; separate skills repo via `npx skills add` | Docs ship in the binary | Subcommand tree |
| Peekaboo | `peekaboo learn` | Full agent guide: instructions, tool catalogue, examples | Prints | From the binary | One guide |
| hk | `hk agent instructions --target codex\|claude-code\|generic` | Project instructions per agent; siblings `agent hooks`, `agent mcp` | Prints | From the binary | Per target |
| mise | `mise skills ls\|sync\|upgrade`; `mise mcp` | Skills shipped by tools installed through the `packslip:` backend, or declared under `[skills]` in `mise.toml` | Links skills (paths not stated on the page) | mise serves the skill for the active tool version | Many, one per tool |
| GitHub CLI | `gh skill install\|preview\|search\|update\|publish` (preview, v2.90.0+, April 2026) | Installer for skills in any repo (`skills/*/SKILL.md`); `gh` does not ship a skill for itself | Installs per `--agent` and `--scope`; nine hosts share `.agents/skills` at project scope | `@tag` or `--pin`; repo, ref and tree SHA written into frontmatter; `update` skips pinned skills | n/a |
| uv, ruff, ty | none in the binaries | `astral-sh/agent-plugins`: plugin `astral` with skills `uv`, `ruff`, `ty` | Claude Code and Codex plugin marketplaces | Independent of the binary | Three skills |
| jj | none | No official skill found; community skills only | | | |

Sources for the table (all read 2026-12-05):
- beads IDE setup — https://beads.gascity.com/getting-started/ide-setup.md **[fetched]**. A third-party plugin warns that two hooks both running `bd prime` double the injected context **[search snippet]**.
- Rex — Flavio Copes, "A deep dive into Rex", https://flaviocopes.com/rex.md **[fetched]** (third-party; official docs not reached).
- agent-browser — https://agent-browser.dev/skills **[fetched]**.
- herdr — Flavio Copes, "How to use Herdr skills and herdr --skill", https://flaviocopes.com/herdr-skills/ **[fetched]** (third-party; whether the printed text includes frontmatter is not stated).
- Playwright — https://playwright.dev/agent-cli/skills **[fetched]**.
- Ramp — https://github.com/ramp-public/ramp-cli **[fetched]**.
- gws — README **[fetched]**, Poehnelt post **[fetched]**, `generate-skills` **[search snippet]**.
- worktrunk — https://worktrunk.dev/claude-code/ **[fetched]**.
- Vercel — https://vercel.com/docs/cli/agent.md (updated 2026-06-06) **[fetched]**.
- Mintlify — "We gave agents better instructions", harkirat-chahal, 2026-11-10, https://www.mintlify.com/blog/mint-instructions **[fetched]**.
- Peekaboo — docs mirror **[search snippet]**. hk — https://hk.jdx.dev/cli/agent/instructions.html **[fetched]**. mise — https://mise.jdx.dev/cli/skills.html **[fetched]**.
- gh skill — https://cli.github.com/manual/gh_skill_install and https://github.blog/changelog/2026-04-16-manage-agent-skills-with-github-cli/ **[fetched]**.
- Astral — https://github.com/astral-sh/agent-plugins **[fetched]**. jj — **[search snippet]**.

Evidence on whether agents use these commands:

**We gave agents better instructions** — Mintlify (as above). **[fetched]**
- Listing `mint instructions` in `--help` did nothing: agents "never ran the command" (Sonnet passed 16% with it, 20% without).
- One pointer line in the repo's `AGENTS.md` made agents run it before the first edit in 30 of 30 tests. A generic pointer reached 66%, one naming task areas 83%, one revised around observed mistakes 100%.
- Pass rates, no guidance / docs pointer / CLI pointer: Sonnet 20 / 57 / 100%, Opus 28 / 72 / 94%, Haiku 6 / 28 / 89%, Codex 36 / 81 / 89%.

**What AI Agents Actually Do When They Use Your CLI** — MemNexus, 2026-02-10. https://memnexus.ai/blog/2026-02-10-agent-help-testing-learnings — read 2026-12-05 **[fetched]**
- Copilot CLI, Claude Code and Kiro went straight to `--help` and drilled down; they opened `agent-help` only when stuck, and then only its disambiguation section. Recommendations: a real subcommand (agents scan command lists, a flag is invisible), cross-references inside `--help`, copyable examples, defaults instead of prompts off-TTY.

**Designing a CLI Skills Protocol for AI Agents** — cliwatch, 2026-02-16. https://cliwatch.com/blog/designing-a-cli-skills-protocol — read 2026-12-05 **[fetched]**
- Proposes `mycli skills` (JSON overview: name, version, skill ids, summaries, workflow steps) and `mycli skills <id>` (steps, examples, output format), as the local, binary-versioned counterpart to a registry. A proposal only.

**flypod** (section 2.2): prompting agents to install a skill produced no installs.

## 5. The Agent Skills format and AGENTS.md

**Agent Skills specification** — agentskills.io (Anthropic opened the format in December 2025; this origin is **[search snippet]** via Simon Willison). https://agentskills.io/specification.md — read 2026-12-05 **[fetched]**
- A skill is a directory with a `SKILL.md`: YAML frontmatter then markdown. Optional `scripts/`, `references/`, `assets/`.
- Required: `name` (1–64 chars, lowercase letters, digits, hyphens, no leading, trailing or double hyphen, must match the directory name) and `description` (1–1024 chars, what it does and when to use it).
- Optional: `license`, `compatibility` (up to 500 chars), `metadata` (string map, for example `version`), `allowed-tools` (experimental).
- Progressive disclosure: metadata about 100 tokens at start-up; body under 5,000 tokens recommended and "under 500 lines"; resources loaded on demand. File references relative, one level deep. Validator: `skills-ref validate ./my-skill`.
- The site has no page on distributing skills or on skills bundled with CLIs or packages.

**How to add skills support to your agent** — agentskills.io. https://agentskills.io/client-implementation/adding-skills-support.md — read 2026-12-05 **[fetched]**
- The spec does not mandate locations. Clients should scan their own directory and the cross-client `.agents/skills/` at project and user level (`~/.agents/skills/`); some also scan `.claude/skills/` for compatibility.
- Project skills override user skills. Catalogue cost 50–100 tokens per skill. Parse leniently. Gate project-level skills on folder trust. Do not prune activated skill text during compaction.

**Client showcase** — https://agentskills.io/clients.md — read 2026-12-05 **[fetched]**, but the list is rendered client-side and came back empty; the directories below come from each vendor's docs and the installers.

**Claude Code skills** — Anthropic. https://code.claude.com/docs/en/skills.md — read 2026-12-05 **[fetched]** (first 100k characters)
- Locations: `~/.claude/skills/<name>/SKILL.md`, project `.claude/skills/`, nested `<subdir>/.claude/skills/`, plugin `<plugin>/skills/<name>/` (invoked as `/plugin:skill`), managed. `.agents/skills` is not mentioned.
- All frontmatter optional. Extra fields: `when_to_use`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `context: fork`, `paths`, `model`, and others. Outside Claude Code only the six spec fields are accepted.
- Description plus `when_to_use` is cut at 1,536 characters in the listing. Body under 500 lines.
- Dynamic injection: a line `` !`command` `` runs before the skill is sent and its output replaces the placeholder. This is the documented mechanism behind stubs that call the binary (`rex skill show`). A non-zero exit aborts the invocation; the command must be permitted (`allowed-tools`).

**Codex: Build skills** — OpenAI. https://learn.chatgpt.com/docs/build-skills.md (redirected from developers.openai.com/codex/skills.md) — read 2026-12-05 **[fetched]**
- Locations: `.agents/skills` in the working directory, its parents and the repo root; `$HOME/.agents/skills`; `/etc/codex/skills`; bundled system skills. `~/.codex/skills` is not mentioned.
- `name` and `description` required. Optional `agents/openai.yaml` (UI metadata, `allow_implicit_invocation`, tool dependencies). The skill list is budgeted at 2% of context. Plugins are the distribution route.

**Other agents** — directories from the vercel-labs/skills agents table (https://raw.githubusercontent.com/vercel-labs/skills/main/docs/agents.md, **[fetched]**), cross-checked where noted:

| Agent | Project | User |
|---|---|---|
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| Codex | `.agents/skills/` | `~/.agents/skills/` |
| Gemini CLI | `.agents/skills/` (also `.gemini/skills/`, docs **[search snippet]**) | `~/.gemini/skills/` (alias `~/.agents/skills/`) |
| Cursor | `.agents/skills/` | `~/.cursor/skills/` |
| GitHub Copilot | `.agents/skills/` | `~/.copilot/skills/` |
| OpenCode | `.agents/skills/` | `~/.config/opencode/skills/` |
| Amp | `.agents/skills/` | `~/.config/agents/skills/` |
| Pi | `.agents/skills/` | `~/.agents/skills/` |
| IBM Bob | `.bob/skills/` (bob.ibm.com docs **[search snippet]**) | `~/.bob/skills/` |
| Goose | `.goose/skills/` | `~/.config/goose/skills/` |

`gh skill install` confirms that Copilot, Cursor, Codex, Gemini CLI, Antigravity, Amp, Cline, OpenCode and Warp share `.agents/skills` at project scope **[fetched]**. Claude Code and IBM Bob are the two in this list that need their own directory.

**AGENTS.md** — stewarded by the Agentic AI Foundation under the Linux Foundation. https://agents.md — read 2026-12-05 **[fetched]**
- Plain markdown, no required fields; the nearest file to the edited file wins; the user's prompt overrides it. Listed readers include Codex, Jules, Cursor, Copilot coding agent, Gemini CLI, opencode, Amp, Zed, Junie, Windsurf, Devin; over 60,000 projects. Claude Code is not in the list (it reads `CLAUDE.md`).

**Installers and registries**
- **skills CLI** — Vercel Labs. https://cdn.jsdelivr.net/gh/vercel-labs/skills@main/README.md and `docs/creating-skills.md` — read 2026-12-05 **[fetched]**. `npx skills add <source> [-g] [-a <agent>] [--skill <name>]`; project lock file `skills-lock.json` (format v2, `install --frozen-lockfile`); discovery in the repo root, `skills/`, tool directories, three levels deep, or paths in `skills.sh.json`; reads `.claude-plugin/marketplace.json`; `metadata.internal: true` hides a skill; 75+ agents.
- **gh skill** — see section 4.
- **Plugin marketplaces** — Claude Code (`claude plugin install … --marketplace owner/repo`) and Codex (`codex plugin marketplace add owner/repo`) accept the same repositories (worktrunk, Astral). Plugins can add hooks, which bare skills cannot.

**Skills bundled with packages** (no standard yet)
- **skills `sync`** — vercel-labs/skills README **[fetched]**: links skills found in installed npm packages and installs packs declared in the `skills` field of `package.json`.
- **Library Skills** — Sebastián Ramírez (tiangolo), undated. https://library-skills.io — read 2026-12-05 **[fetched]**. Skills embedded in each released package; `uvx library-skills` / `npx library-skills` symlinks them into `.agents/skills` (and `.claude/skills` when `.claude/` exists), so upgrading the library upgrades the skill. Adopters named: FastAPI, Streamlit.
- **TanStack Intent** — TanStack, alpha. https://tanstack.com/intent/latest — read 2026-12-05 **[fetched]**. `skills/<name>/SKILL.md` inside the npm tarball; "The package version becomes the skill version"; `intent stale` flags skills whose source docs changed.
- **antfu/skills-npm** — https://github.com/antfu/skills-npm — read 2026-12-05 **[search snippet]**. Expects a `skills/` directory per package and symlinks it for agents.
- **mise `packslip:`** — tools can ship a skill that mise serves for the active version (section 4).

## Names checked that did not exist or have changed

- `primer.style/cli`: redirects to `github.com/primer/cli/`, which is a 404. The guidelines were not readable today.
- `~/.codex/skills`: not a documented Codex location; the user directory is `~/.agents/skills`.
- `gws mcp`: described in the March 2026 post, absent from the current README.
- `uv --skill` or similar: does not exist; Astral ships a separate plugin repository (the URL `astral-sh/claude-code-plugins` now shows the name `astral-sh/agent-plugins`).
- `jj`: no official agent skill or command found.
- `gh skill`: exists (public preview since April 2026), but it is an installer, not instructions for `gh` itself.
- A standard `llms` command for CLIs: not found.
- A ratified agent-detection variable: none. `AI_AGENT` is an open proposal with partial adoption; `AGENT` is its legacy form.
- "Build a CLI for AI agents and humans" on the Google Cloud blog (returned by search): 404.

## Practices with the strongest support

1. **stdout carries only the answer; diagnostics, progress and prompts go to stderr.** clig.dev, Heroku, Vercel, Chow, anc, Garbas, tumf, Enyioha.
2. **`--json` on every data-returning command, treated as a versioned contract.** clig.dev, gh, Rust CLI book, Vercel, Chow, anc, tumf, Enyioha, flypod, Algolia, InfoQ, Garbas.
3. **Never prompt without a TTY; fail fast and name the flag to pass; provide `--yes` and a no-prompt switch.** clig.dev, Heroku, Vercel, Chow, anc, Garbas, tumf, Speakeasy, Ramp, MemNexus (observed hang), InfoQ.
4. **Errors carry a stable code and the next command; list valid values; validate before any side effect.** Vercel, flypod, Chow, anc, Enyioha, Keyboards Down, Ronacher, Anthropic (tools), clig.dev.
5. **Exit 0 on success, 2 on usage error, and a short documented table for the rest.** clap, Vercel, Garbas, tumf, Enyioha, flypod, printing-press, InfoQ. The table itself is not agreed.
6. **`--dry-run` on mutations and idempotent retries.** clig.dev, Chow, anc, Poehnelt, Algolia, Vercel, tumf, Enyioha, Agent-First.
7. **Bounded output by default, with the way to get more stated in the output.** Chow, anc, AXI, printing-press, Vercel, Anthropic (tools), Zechner, Bun.
8. **Field selection to cut tokens.** gh `--json fields`, Vercel `--fields`, printing-press `--select`/`--compact`, tumf, gws field masks, Anthropic concise mode.
9. **`--help` with examples at every level, offline and without auth; it is the first thing agents read.** clig.dev, Willison, Claude Code docs, MemNexus (observed), Mastykarz (measured), Vercel, Enyioha, Garbas, Playwright.
10. **One consistent vocabulary of verbs and flags, matching common usage.** Chow, Vercel, Garbas, Enyioha, Heroku, Cloudflare.
11. **Instructions served by the binary so they match its version, with only a thin stable stub installed.** agent-browser, Rex, beads `bd prime`, herdr `--skill`, Peekaboo `learn`, Speakeasy `agent`, hk, Chow (layer 3), cliwatch; Mintlify and flypod document the failure of static installed copies.
12. **A one-line pointer in `AGENTS.md`/`CLAUDE.md` (or a session hook) is what makes agents run the instructions command.** Mintlify (measured), beads, Vercel `agent init`, Steinberger, cliwatch, Cloudflare.
13. **Colour and animation off when not a TTY or when `NO_COLOR` is set.** no-color.org, clig.dev, Heroku, gh, Vercel, anc.
14. **Long-running work: `--wait` with a timeout, or return an id and a status command.** Vercel, Chow, Enyioha, clig.dev.
15. **Resolve mode once in shared code and lint against ad-hoc `isTTY`/env checks.** Vercel; implied by Chow's "generate all layers from one source" and by Cloudflare's and Atlassian's shared schema.

## Disagreements and open debates

- **What an agent should get by default.** JSON automatically when piped or detected (Ramp, printing-press, Supabase, Cloudflare); human text unless `--json` is passed (Vercel: piping "changes no mode"); markdown (Garbas); TOON (AXI); terse plain text (Zechner). HN commenters argue JSON wastes tokens on small outputs. No independent benchmark settles it.
- **Whether to detect agents at all.** Vercel, Supabase, Bun and Psalm change behaviour on detection; Garbas says TTY detection is enough; AgentPatterns and issue #136 say detection must stay cosmetic and never relax confirmation; a commenter on #136 notes agents often need more detail than CI, not less.
- **`AI_AGENT` versus `AGENT`, and the value format.** Claude Code emits `claude-code_<version>_agent`, Vercel recommends `name@version` (which the proposal's character set forbids), Bun reads only `AGENT=1`, Codex and Gemini CLI set neither.
- **Raw JSON payloads versus flat flags as input.** Poehnelt argues for payloads; Mastykarz measured them at 4–11 times the cost and failing on weaker models and on PowerShell quoting. Flat flags plus an optional payload is the measured-safe position.
- **CLI versus MCP.** Steinberger, Ronacher, Willison and Claude Code's docs prefer CLIs; Zechner found no protocol effect once the tool is well designed; AXI and Atlassian measured CLI ahead; Smithery (**[search snippet]**) found CLI runs sometimes use more total tokens; InfoQ recommends offering MCP as well. Several tools ship both from one core (Atlassian, printing-press, mise, hk).
- **Is `--help` enough?** Willison, Playwright and Claude Code's docs say yes. Poehnelt, Algolia, Chow and tumf add a schema or describe command. Mintlify shows a command listed only in `--help` is not run for guidance. MemNexus shows agents consult extra guidance only when stuck.
- **Installed skill, binary-served text, or live docs.** Copies drift (Playwright, herdr via `npx skills add`); stubs that call the binary need shell permission in the agent (Rex, agent-browser); auto-refresh writes into user directories (Ramp); live docs need the network (Mintlify). flypod found users do not install skills when asked.
- **Where skills go.** `.agents/skills` is shared by most agents, but Claude Code documents only `.claude/skills` and IBM Bob only `.bob/skills`, so every installer writes to at least two places.
- **Exit-code tables.** Code 3 means auth, not found or validation depending on the tool; 4 means retryable, auth or permission. sysexits is deprecated and unused. Vercel keeps to 0/1/2 and puts the detail in the error `reason`.
- **`--yes` versus `--force`, and who may pass them.** Chow separates confirm (`--yes`) from destructive bypass (`--force`); HN commenters propose dry-run by default with `--commit`; Vercel forbids agents from adding `--yes` without human approval and adds an effects digest.
- **No-argument behaviour.** clig.dev: concise help. AXI: live content.
- **Envelope or not.** `{ok, data, error}` on stdout for both outcomes (tumf, flypod, Ramp) versus noun-keyed success on stdout and an error document on stderr (Vercel).
