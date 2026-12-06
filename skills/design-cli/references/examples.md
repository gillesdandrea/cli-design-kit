# The convention as commands

These examples show [`convention.md`](convention.md) applied to an invented brick, `acme`, which manages agents and has a `check` command. The shapes follow the rules; the values are invented.

## Starting the program

```console
$ acme --version                    # -V also works; -v never means version   (A2)
acme 0.1.0 (dfbc16c 2026-12-04)

$ acme --help | tail -1             #                                          (E3)
Are you an AI? Run `acme --skill` unless the skill is already in your context.

$ acme                              # help on stderr                          (A6)
$ echo $?
2
```

## The skill (G1)

```console
$ acme --skill                      # the guide, a valid SKILL.md, in any directory
$ acme --skill flows                # a second skill, acme-flows
$ acme --skill flows timers         # one of its reference files
$ acme --skill list                 # the index
```

## `status` (F5)

```console
$ acme status                       # a probe that writes nothing
set up: yes   baseline: 3 days old, current

$ acme status                       # outside a project
acme: this directory is not set up for acme
hint: acme init
$ echo $?
3
```

## Listing and JSON (B3, C3, C4, C5)

```console
$ acme agent list                   # ls also works; help shows "list, ls"
$ acme agent list --json
{"schema":"acme.agent.list/1","items":[{"id":"a852570c","name":"docs/reviewer","state":"working"}],"incomplete":false}

$ acme agent list --json            # one source did not answer
{"schema":"acme.agent.list/1","items":[],"incomplete":true,"reason":"host east is unreachable"}

$ acme agent list --limit 50 --json # the limit cut the listing
{"schema":"acme.agent.list/1","items":[…],"incomplete":false,"truncated":true,"next":["acme agent list --limit 200"]}
```

A bare array (`[{"id":…}]`) cannot say "incomplete", which is why C3 forbids it.

## Errors (D1 to D4)

```console
$ acme agent status rev
acme: no agent named "rev" in project docs
hint: acme agent list --all
$ echo $?
3

$ acme agent status rev --json      # stdout is empty; this line is on stderr
{"schema":"acme.error/1","error":{"code":"not-found","message":"no agent named \"rev\" in project docs","hint":"acme agent list --all"}}

$ acme agent list --al
acme: unknown flag --al
hint: did you mean --all? See `acme agent list --help`
$ echo $?
2

$ acme agent list --al --json       # a usage error has the same JSON form    (D2)
{"schema":"acme.error/1","error":{"code":"usage","message":"unknown flag --al","hint":"did you mean --all? See `acme agent list --help`"}}
```

## A negative result is a result (D5, C6)

```console
$ acme check --json                 # on stdout, exit 1: the negative verdict (D7)
{"schema":"acme.check/1","outcome":"regressed","new":3,"next":["acme check --verbose"]}

$ acme check                        # the same result as text
3 new findings
→ acme check --verbose

$ acme agent wait reviewer --until idle --timeout 10m --json    # on stdout, exit 124 (F4)
{"schema":"acme.agent.wait/1","outcome":"timed-out","state":"working"}
```

## `setup` (G3, G5)

```console
$ acme setup claude codex bob       # the agents named, separated by spaces
claude  hooks created    ~/.claude/settings.json
        skill created    ~/.claude/skills/acme
codex   hooks created    ~/.codex/hooks.json
        skill created    ~/.agents/skills/acme
bob     hooks unchanged  ~/.bob/settings/settings.json
        skill created    ~/.bob/skills/acme

$ acme setup                        # no agent named
acme: name the agents: setup claude codex bob (found: claude, codex)
hint: acme setup claude codex
$ echo $?
2

$ acme setup --remove               # found: the agents with something installed
acme: name the agents: setup claude codex bob --remove (found: claude, codex, bob)
hint: acme setup claude codex bob --remove
$ echo $?
2

$ acme setup --check                # every agent found; exit 0 when all is current, else 1
$ acme setup codex --remove         # take out what setup installed for codex, nothing else
$ acme setup claude --dry-run       # what would change
$ acme setup claude --project       # this repository instead of the account
$ acme setup --snippet              # the line for AGENTS.md
$ acme setup claude --mcp           # in a brick with an MCP server
```

`--remove` takes out what belongs to each agent named. What all three share goes with the last of them, so `acme setup codex --remove` leaves it for `claude` and `bob`.

The agent is an argument, so every flag is on one page, `acme setup --help` (E5).

A brick can have three commands with close names when each has its own object: `init` sets up this repository, `install` fetches tools, `setup` wires the agents. Its root help groups them and starts each line with that object.
