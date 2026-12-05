# verify

`verify` checks a built brick binary against the brick CLI convention (`skills/design-cli/references/convention.md`). It runs the binary from outside and reports, for each rule id it can measure that way, `pass`, `fail`, `skip` or `excepted`. It works on a binary in any language.

## Running it

```bash
cd tools/verify
bun install
bun src/verify.ts path/to/config.json          # text report
bun src/verify.ts path/to/config.json --json   # the same report as one JSON object
```

From the repository root: `bun tools/verify/src/verify.ts <config.json>`.

Probes run in the directory you start `verify` from, except the ones the convention says to run in an empty directory (A1, G1, and F5's second run), which run in a fresh temporary directory. Start it inside a project to probe the brick there, or in an empty directory to probe it outside one.

The report has one line per rule: the id, the level, the verdict and one line of evidence (the command run and what it showed). A summary line follows, then the list of declared exceptions.

```text
A4  MUST   fail      acme agent list: no exit after 2000 ms with stdin closed; killed (a prompt or a wait)
```

`skip` means the rule could not be measured with this config or this binary. The evidence says what is missing.

`excepted` means the rule failed only on commands that a declared exception covers (see Exceptions). It counts as a pass for the exit code.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | No MUST rule fails. An `excepted` rule counts as a pass. A failing SHOULD rule is reported and does not change the exit code. |
| 1 | At least one MUST rule fails. |
| 2 | Usage error, or the config is missing or invalid. |

## Config

A JSON object. Paths are relative to the config file. Unknown keys are an error.

```json
{
  "bin": "./target/release/acme",
  "readCommands": ["status", "agent list", "agent show reviewer"],
  "listCommand": "agent list",
  "notFoundCommand": "agent show nobody",
  "stateDirs": ["~/.local/state/acme"],
  "sessionNoteCommand": "hook session-start",
  "cwdDependent": true
}
```

| Key | Required | Meaning |
|---|---|---|
| `bin` | yes | The binary. A path, or a bare name looked up on `PATH`. |
| `runner` | no | A program to start `bin` with, such as `bun` for a script. |
| `brick` | no | The brick's name, used in `<brick>: …` errors, schema ids, the version line and the skill name. Default: the file name of `bin` without its extension. |
| `readCommands` | no | Commands that change nothing and print a result, without the binary's name (`"agent list"`). Words are split on spaces; quotes group words. Used by A3, A4, C1 to C4, D2 to D4, F1, F5. |
| `listCommand` | no | A command that prints a listing, for C5. It is also treated as a read command. |
| `notFoundCommand` | no | A read command that names something that does not exist, expected to exit 3. Used by C1, D1 to D4. |
| `stateDirs` | no | Directories compared before and after the reads, for F1. A leading `~` or `~/` is the home directory (`~user` is left as written). `$VAR` and `${VAR}` expand from the environment anywhere in the entry; a variable that is not set is a config error. Expansion comes first, then a relative path is resolved against the config file's directory. Only `stateDirs` is expanded. |
| `sessionNoteCommand` | no | The command that prints the session-start note, for G4. |
| `cwdDependent` | no | `true` when the brick's behaviour depends on the current directory, for A5. |
| `probeAllCommands` | no | `true` to run the unknown-flag probe (A3) and the closed-stdin probe (A4) on every command found in `--help`, not only on the configured ones. See Safety. Default `false`. |
| `timeoutMs` | no | How long each probe may run before it is killed. Default 5000. |
| `exceptions` | no | Granted exceptions to a rule for one command. See Exceptions. |

## Exceptions

A brick can be granted an exception to a rule for one command. The declaration lives in the brick's own repository, in its verifier config. Each entry has five keys, all required, all non-empty strings:

```json
"exceptions": [
  {
    "rule": "A4",
    "command": "agent list",
    "reason": "agent list waits for every host to answer; a --timeout flag is planned",
    "grantedBy": "the acme owner",
    "grantedOn": "2026-12-05"
  }
]
```

- `rule` is a convention id, such as `A4`.
- `command` is the command path the exception covers, without the binary's name and without arguments (`agent list`). An alias names the same command.
- `grantedOn` is a date, `YYYY-MM-DD`.

A missing key, an empty value, an unknown key, a rule that is not an id, or a date that is not a date is a config error (exit 2).

An exception covers its rule id and its command, nothing more. It turns no probe off: the rule runs as usual, then each of its failures is matched against the exceptions by rule id and command. When every failure is covered, the verdict is `excepted`, and the evidence names the command and the reason. When a failure on another command remains, the rule fails on it, and the evidence still says which exception was applied. A failure on the root, or one that is not about a single command (the version line, the root help, the skill), is never covered.

The report always ends with every declared exception: rule, command, whether it was applied, the reason, who granted it and when. An exception that covered nothing is listed as `not applied`. A config with none ends with `Declared exceptions: none`. Under `--json` the same list is the `exceptions` field.

## Safety

`verify` runs only commands that change nothing, unless the config names them:

- The command tree is read from `--help` alone. For every command found there, `verify` runs `<command> --help`, and `<command> -h` only when that help lists `-h`. Nothing else runs on a command found this way.
- The unknown-flag probe (`--no-such-flag`) and the closed-stdin probe run on the root and on the configured commands. A parser that ignores unknown flags would run the command, so `verify` does not send them to other commands unless `probeAllCommands` is `true`. Set it only for a brick whose commands are all safe to run with no arguments.
- `--version`, `-V`, `-v` and `--skill` run on the root.
- Every probe has a timeout, stdin closed (it reads end of file), and no shell.

The probes' environment is yours, without `NO_COLOR`, `FORCE_COLOR`, `CLICOLOR` and `CLICOLOR_FORCE`, and with `TERM=xterm-256color`.

## Rules

The convention lists A1 to A6, B1, B4, C1 to C5, D1 to D4, E1, E3, F1, F5, G1, G4 and H2 as checkable by probing. `verify` has a rule for each.

| Id | Level | What is probed | Config needed |
|---|---|---|---|
| A1 | MUST | `--help` and `-h` on the root and on every command in the help tree, in an empty directory: exit 0, help on stdout. | none |
| A2 | MUST | `--version` and `-V` print one line, `<brick> <semver> (<commit> <YYYY-MM-DD>)`, exit 0. `-v` must not print a version. | none |
| A3 | MUST | `--no-such-flag` on the root and the configured commands exits 2 with a message on stderr. | `readCommands` |
| A4 | MUST | The bare root and the configured commands exit with stdin closed before the timeout. | `readCommands` |
| A5 | MUST | The root help lists `-C`. | `cwdDependent: true`; skips otherwise |
| A6 | SHOULD | The bare root exits 2 with help on stderr and nothing on stdout. | none |
| B1 | MUST | Command names, aliases and long flags in every help page are lower-case words joined by hyphens. | none |
| B4 | MUST | In every help page: `-h`, `-V`, `-q`, `-v` stay paired with `--help`, `--version`, `--quiet`, `--verbose`; `-C`, `--timeout`, `--limit`, `--color` take a value; `--json`, `--dry-run`, `--all` and the paired flags take none. | none |
| C1 | MUST | Read commands print no diagnostic line on stdout (`<brick>:`, `warning:`, `error:`, `hint:`, `note:`); under `--json` every stdout line is JSON; errors leave stdout empty. | `readCommands` |
| C2 | MUST | `--help` and the read commands: no escape code when piped, and piped output without `--json` is not JSON. Under a pseudo-terminal, no escape code with `NO_COLOR=1` nor with `TERM=dumb`. | `readCommands` for more than `--help` |
| C3 | MUST | Each read command with `--json` at the end and at the start prints one JSON object on one line; a bare array or exit 2 fails. | `readCommands` |
| C4 | MUST | Each JSON object's first field is `"schema": "<brick>.<command path joined by dots>/<n>"`. | `readCommands` |
| C5 | MUST | The listing has a `schema` and an `items` array; `incomplete` and `truncated` are booleans; `incomplete: true` has a `reason`, `truncated: true` a `next`. | `listCommand` |
| D1 | MUST | A usage error (`--no-such-flag`) and the not-found error print `<brick>: <cause>` on stderr, then at most a `hint: …` line. | `notFoundCommand` for the second half |
| D2 | MUST | `--json --no-such-flag` on the root and on the first read command, and the not-found command with `--json`: stdout empty, one line on stderr, `{"schema":"<brick>.error/1","error":{"code","message","hint"}}`. | `notFoundCommand` for the last probe |
| D3 | MUST | Usage errors exit 2; the not-found command exits 3, as text and with `--json`. | `notFoundCommand` for exit 3 |
| D4 | MUST | Every `--json` probe that exits non-zero carries `error.code` on stderr or `outcome` on stdout. | `readCommands`, `notFoundCommand` |
| E1 | MUST | The root help has at most 60 lines and lists no command twice. The evidence names its sections; whether they follow who runs each command needs a reader. | none |
| E3 | MUST | The last line of the root help is ``Are you an AI? Run `<brick> --skill` unless the skill is already in your context.`` | none |
| F1 | MUST | Each read command, `--help`, `--version` and `--skill` leave `stateDirs` unchanged (paths, sizes, modification times, contents). Runs before every other rule. | `stateDirs` |
| F5 | MUST | The `status` read command exits 0 or 3, here and in an empty directory. | `status` in `readCommands` |
| G1 | MUST | `--skill` in an empty directory exits 0 and prints frontmatter with `name: <brick>` and a `description`. When the skill names other guides as `` `<brick> --skill <topic> [<file>]` ``, each prints with exit 0, a topic's `name` is `<brick>-<topic>`, `--skill list` exits 0, and `--skill no-such-topic` exits 3. | none |
| G4 | MUST | The session note exits 0, has at most ten lines, and its last line names `<brick> --skill`. Plain text only. | `sessionNoteCommand` |
| H2 | SHOULD | `--help` and `--version` answer in under 100 ms: the median of three runs, process start included. | none |

When a rule probes several things, any failure fails it and the evidence shows the first one with a count of the others. When nothing fails but a part could not be measured, the rule skips and says which part.

### Limits

- A3 probes unknown flags only. It does not probe unknown commands, bad values or missing arguments, because on a root that takes a positional argument an unknown command could run something.
- The command tree comes from help text. A command line is an indented name in a section whose heading is not about options, usage, arguments, examples or exit codes. Help in another layout may hide commands from A1, B1 and B4.
- C2's terminal half needs a Bun whose `Bun.spawn` takes a `terminal` option (it has `Bun.Terminal`). With an older Bun, or on Windows, that half skips.
- H2 measures from outside, so a script run with `runner` includes the runner's start-up time.

## Tests

```bash
cd tools/verify
bun test
bunx tsc --noEmit
```

The tests run a fake brick, `test/fixtures/acme.ts`, that follows the convention. `ACME_BREAK=<name>` makes it break one rule; the names and their rules are in `BREAKS` in that file. `test/fixtures/acme.json` is its config. `test/fixtures/acme-excepted.json` is the same config with an exception to A4 for `agent list`.

To see the report for a command that hangs, without and with the exception:

```bash
ACME_BREAK=hang bun src/verify.ts test/fixtures/acme.json            # A4 fails, exit 1
ACME_BREAK=hang bun src/verify.ts test/fixtures/acme-excepted.json   # A4 excepted, exit 0
```
