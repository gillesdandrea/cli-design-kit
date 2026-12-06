# The skill inside the CLI

Each brick compiles its skill into the binary and prints it with `--skill`. What `setup` installs in an agent is a short stub that tells the agent to run that command, so the guide always matches the installed binary. A brick with more than one guide addresses them as `--skill <topic>`, and each topic that has its own reason to be used is installed as its own stub.

The owner agreed to this design on 2026-12-05: the stub, `--skill <topic>`, and the `setup` flags. On 2026-12-06 the owner decided that `setup` acts only on the agents it is given. The rules are G1 to G5 in [`convention.md`](convention.md).

## How agents find instructions

Five findings decide the design. Their sources are in the kit's `docs/sources/web-agent-clis.md`, read on 2026-12-05.

1. **A line in `--help` is not enough.** Mintlify listed its instructions command in `--help` and agents "never ran the command". One line in the repository's `AGENTS.md` made them run it in 30 tests of 30. A line that named the tasks did better than a generic one (83% against 66%).
2. **Agents read `--help` first and extra guidance only when stuck** (MemNexus, observed on three agents).
3. **Agents do not install skills when asked.** A note asking for it reached 123 installs of a tool and produced no installed skill (flypod).
4. **Installed copies drift.** Playwright's and herdr's installed skills are copies that stay at the version that was installed. Rex and agent-browser install a stub and serve the content from the binary to avoid this.
5. **A short skill with opinions beats a long one.** Arize measured a 341-line skill ahead of a 2,187-line one. The Agent Skills specification recommends under 500 lines and under 5,000 tokens.

So the skill reaches an agent through four routes, and a brick uses all that apply:

| Route | Works when | Cost in context |
|---|---|---|
| The last line of `--help` (rule E3) | always, with nothing installed | none |
| One line in the repository's `AGENTS.md` | the repository uses the brick; all three harnesses read the file | one line |
| The installed stub | a person ran `setup` once | the description, a few dozen tokens |
| The session-start note | the session has facts of its own (rule G4) | ten lines at most |

The second route is the one with a measurement behind it. `<brick> setup --snippet` prints the line (rule G5).

## The format

`<brick> --skill` prints a complete skill file in the Agent Skills format:

```markdown
---
name: acme
description: Start, prompt and watch other agent sessions with the acme command line. Use when your session note says you are an acme agent, or when the task is to delegate work to another agent.
---

# acme
…
```

- **`name`** is the brick's name: lower case, hyphens, 64 characters at most. The specification requires it to match the directory it is installed in.
- **`description`** says what the skill is for and when to use it, in 1,024 characters at most (the specification's limit; Claude Code cuts the listing at 1,536). It is the only part every session pays for.
- **The frontmatter is always there**, so `<brick> --skill > SKILL.md` gives a valid file.
- **It works anywhere.** A skill may add a section built from the current project, but the static part prints with exit 0 in an empty directory.

## What goes in it

The skill holds what `--help` cannot: judgment and sequence. The installed binary is the authority for command syntax.

- When to use the brick, and when not to.
- The handful of commands an agent uses in a turn, in the order it uses them.
- How to read a result: each `outcome` and exit code, and what to do next.
- What belongs to the user and must not be decided by the agent.
- Where the rest is: `<brick> <command> --help` for syntax, `--skill <topic>` for depth.

It does not repeat flag tables. The budget is **150 lines and 8 KB for the main skill**, checked by a test.

## Versioning with the binary

The skill is a file in the repository, compiled in: `include_str!` in Rust, a text import in TypeScript. It has no version of its own. It is the skill of the binary that prints it, and `--version` identifies that binary down to the commit (rule A2).

Tests keep it true (rule G2):

- the output of `--skill` equals the file, byte for byte;
- every `<brick> …` code span in it parses with the real parser;
- every command and flag it names exists;
- it fits its budget.

A change of behaviour and the change to the skill are one commit.

## What `setup` installs

`<brick> setup <agent>…` writes a stub into the skill directory of each agent named, separated by spaces: `setup claude codex`. The agents are `claude`, `codex` and `bob`. With none named, `setup`, `setup --remove` and `setup --dry-run` exit 2 and list the agents found, and `setup --check` reports every agent found (rule G3). The directories:

| Agent | User scope | Project scope (`--project`) |
|---|---|---|
| Claude Code | `~/.claude/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` |
| Codex, and most other agents | `~/.agents/skills/<name>/SKILL.md` | `.agents/skills/<name>/SKILL.md` |
| IBM Bob | `~/.bob/skills/<name>/SKILL.md` | `.bob/skills/<name>/SKILL.md` |

No harness documents reading another's directory, so the installer writes all three.

The stub, after Rex's:

```markdown
---
name: acme
description: <the same description as the embedded skill>
metadata:
  acme-stub: "1"
---
<!-- Installed by "acme setup". Remove it with "acme setup --remove". -->

Run `acme --skill` and follow the guide it prints. The guide comes from the
installed acme, so it describes the commands of that version.

If the command fails, start with `acme --help`.
```

- Upgrading the binary changes the guide. Nothing is installed again.
- The stub changes only when the description or the stub's wording changes. Its number lets `setup --check` report `current`, `outdated`, `missing` or `foreign` (a skill of that name that the brick did not install, which `setup` leaves alone).
- `setup` is run by a person or by an orchestrator, once per machine. It is idempotent, has `--dry-run` and `--remove`, and reports what it did per agent (rule G3).

**The cost of a stub** is one shell command before the guide is read, and that command may ask for approval. Agents that already run the brick's commands usually have the prefix allowed. In Claude Code a stub can also carry a line that the harness runs itself before sending the skill (a line starting with `!` and the command in backquotes, documented in Claude Code's skills page). The plain sentence comes first, because it works in all three harnesses.

**The alternative** is to install the whole skill as a copy or a link. A link fits a brick that runs from a checkout. For a compiled binary there is no directory to link to, and a copy is stale after the next upgrade until someone runs `setup` again. A brick that installs copies makes `setup --check` compare the installed copy with the binary, and its session note says when they differ.

## The session-start note

A note is justified when the session has facts the agent cannot find cheaply: its agent id, its task token, an index of what is stored. A brick with no such facts adds no note.

A good note has about seven lines: who the session is, the trust rule for messages, the few verbs it will need, and "Run `<brick> --skill` for the rest". Ten lines is the limit (rule G4).

The limit has a practical reason. Codex gives hook output about 2,500 tokens and Claude Code 10,000 characters, shared by every hook of every tool.

## More than one skill

| Command | Prints |
|---|---|
| `<brick> --skill` | the main skill, named `<brick>` |
| `<brick> --skill <topic>` | the skill named `<brick>-<topic>` |
| `<brick> --skill <topic> <file>` | one reference file of that skill (`references/<file>.md`) |
| `<brick> --skill list` | the index: each skill and file with its description and size; JSON with `--json` |

`--skill` stands alone on the line; it prints and exits. Whatever follows `--skill` is a topic, in either spelling (`--skill flows`, `--skill=flows`), which is what a clap flag with optional values gives without special code. An unknown topic is a `not-found` error (exit 3) whose hint is the index. `list` is the one reserved topic name.

**When to make a second skill, and when a reference file.**

- **A second skill** when the reason to use it differs: one skill for an agent doing a task, another for whoever writes a flow. Each has its own description, so the harness offers each at the right moment, and each is installed as its own stub.
- **A reference file** when the reason is the same and the detail is needed rarely. The skill names its files and says when to read each, which is the progressive disclosure the Agent Skills format is built on.
- **Neither** when the detail is syntax. That is `--help`.

**The index is in the main skill too.** Its last section lists the other guides with one line each, as commands to run. An agent that has read the main skill never needs to guess a topic name.

A brick stays at one skill until it has a second audience.

## The same text over MCP

For a brick that has an MCP server (see [`mcp.md`](mcp.md)): the server's `instructions` say "run `<brick> --skill` for the guide", and the server may also offer the embedded text as the resource `skill://<brick>/SKILL.md`. Both come from the same bytes as `--skill`. Neither replaces the stub.
