---
name: design-cli
description: The brick CLI convention, applied. Use when adding or changing a command, flag, JSON output, error or exit code in a CLI that agents and people both drive; when starting a new CLI in Rust or TypeScript; when reviewing a CLI against the convention; when changing a CLI's --skill guide or its setup command.
---

A CLI here is a **contract** with its callers: the command line, each result, each error, each exit code. `references/convention.md` states the contract's rules, each with an id (A2, C4, D2…), a level and a check. Read it before any branch below, and cite rule ids in everything you write. `references/examples.md` shows each rule as a command and its output.

Pick the branch that matches the task.

## Design a command or a new CLI

Write the contract before any code, in this order:

1. **Tree.** The commands in the shape rule B2 gives this tool, with the shared verbs (B3) and reserved flags (B4). One line per command.
2. **Per command.** What it reads, what it writes, its arguments and flags, one example, whether it can wait (F4).
3. **Per result.** The text, and the JSON object with its schema id (C4). Where a command can stop midway: each `outcome` and its `next` command (C6, D5).
4. **Per failure.** The error slug, the hint, the exit code (D1 to D4). One exit table for the whole tool: one meaning per number (D3).
5. **Skill delta.** What an agent must know that `--help` cannot say (`references/skill-in-cli.md`). It ships in the same commit as the behaviour.

Done when every command in the tree has items 2 to 4 written and the owner has agreed to them.

The task's commands are the scope. An MCP tool, a second skill or an alias is the owner's decision (below).

## Review a CLI

1. **Run it.** `<tool> --version`, `<tool> --help`, `--help` of every command, `<tool> --skill`. Run commands that change nothing; for any other, read its code.
2. **Read its recorded decisions** (a decisions file, ADRs, `AGENTS.md`). A recorded decision that departs from the convention stands: report the difference.
3. **Verify.** The verifier probes the built binary for the rules checkable from outside. It is `tools/verify` in the cli-design-kit checkout that holds this skill, two directories above this file; its README gives the config and the command. When the skill was installed without the kit, say in the report that the verifier was not run.
4. **Misuse it** as a caller would, each time with and without `--json`: a mistyped flag, a missing argument, a name that does not exist, the same command twice, the command outside a project. Record exit status, stdout and stderr.
5. **Read for what no rule states**: a failure that leaves something half done, an empty answer that could also mean "could not look", data with no sign of its age, a destructive command that does not print the target it resolved.

Done when every MUST rule has a verdict (met, partly, unmet, not applicable) with its evidence.

Report one line per finding: the problem as a caller meets it, the rule id, the evidence (the command and what it printed, or `path:line`), a priority. **P1** the caller is misled, **P2** the tool differs from the others for no reason, **P3** polish. Mark each line as run or read.

## Fix a finding

`references/rust.md` and `references/typescript.md` give each mechanism for its stack: the error enumeration, the output module, the conversion of parser errors, the help test, the JSON shape test, the skill test. Read the one for this tool's stack. Where a sibling tool already has the mechanism, copy it from there and keep this tool's names.

A change to an exit code, a JSON field or a command name reaches every **caller**: other tools' skills, orchestration scripts, hooks, this tool's own skill. List them first, change them in the same unit, and bump the schema id (C4) when a field is removed, renamed or retyped.

Done when the finding's check in the convention passes and every caller on the list is changed or named as out of reach.

## Change the skill or `setup`

`references/skill-in-cli.md` gives the design: what `--skill` prints, what goes in the guide and its budget, the stub that `setup` installs for each agent, the session-start note, and when a second skill is justified. The rules are G1 to G5.

Done when the tool's skill tests pass (G2) and `setup claude codex bob --dry-run` reports what the design says for each agent.

## The owner decides

- Leaving a MUST rule unmet.
- A new exit code, a renamed command or a removed field in a tool that others call.
- An MCP server (`references/mcp.md` has the four conditions) or a second skill.

State the question with a recommendation, and continue with the work that does not depend on the answer.
