# Brick CLI convention 1

The owner agreed this convention on 2026-12-05 for the bricks: small command-line tools in Rust and TypeScript that agents and people both drive. Each rule has an id, a level and a way to check it on a built binary or in the repository. **MUST** rules are the ones a brick is checked against. **SHOULD** rules are defaults a brick may leave with a recorded reason.

Each rule names where it comes from: the bricks' own practice, or prior art (details in the kit's `docs/prior-art.md`). [`examples.md`](examples.md) shows the rules as commands and output, for an invented brick named `acme`.

The convention is the same for Rust and TypeScript. [`rust.md`](rust.md) and [`typescript.md`](typescript.md) give the two implementations.

## The owner's decisions of 2026-12-05

| Point | Decision | Rules |
|---|---|---|
| An error under `--json` | one JSON line on stderr, stdout empty; a negative result stays a result on stdout | D2, D5 |
| JSON version | a schema id per output, `<brick>.<command>/<n>` | C4 |
| Exit codes | a shared core (0, 1, 2, 3, 124, 130); 4 to 99 belong to each brick | D3 |
| Piped output | text unless `--json`; no detection of agents | C2, F7 |
| What `setup` installs | a stub that tells the agent to run `<brick> --skill` | G3, [`skill-in-cli.md`](skill-in-cli.md) |
| A shared library per stack | not now; extracted when the ticket brick is built, with it as first user | last section |
| Several skills | `--skill <topic> [<file>]` and `--skill list` | G1 |
| A JSON self-description | `--contract`, as a SHOULD | G6 |
| `list` and `ls` | both work and help shows `list, ls` | B3 |
| Installer verb | `setup` in every brick; a brick that already has other verbs for it adds `setup` and keeps the old ones documented | B3, G3 |
| `setup` flags | `--check`, `--remove`, `--dry-run`, `--project`, `--snippet`, `--mcp` | G3 |
| The agents `setup` acts on | the agents named, every time (decided on 2026-12-06); with none named it exits 2 and lists the agents found; `--check` alone reports every agent found | G3 |
| Version flag | `-V`; `-v` never means version | A2 |
| Flag spelling | lower-case words joined by hyphens | B1 |
| Flags in help | every flag is documented where it is accepted | E5 |
| A brick whose CLI and MCP verbs differ | both vocabularies stay; help and the skill give the mapping | [`mcp.md`](mcp.md) |
| Bob's skill directory | `~/.bob/skills` and `.bob/skills`, the documented ones | G3, [`skill-in-cli.md`](skill-in-cli.md) |

## A. Starting the program

| Id | Level | Rule | Check | From |
|---|---|---|---|---|
| A1 | MUST | `--help` and `-h` work on the root and on every command. They exit 0, print on stdout, and need no network, repository, daemon or configuration. | run each in an empty directory | clig.dev, Vercel |
| A2 | MUST | `--version` and `-V` print one line, `<name> <semver> (<commit> <build date>)`, and exit 0. `-v` never means version. | run; match the pattern | Rex `version`; a stale install found in two bricks |
| A3 | MUST | An unknown command, an unknown flag, a bad value or a missing argument exits 2 and does nothing. The message names the valid form or the nearest valid name. | run with `--no-such-flag` on every command | clap, Vercel, every exit table read |
| A4 | MUST | No command prompts. A command that needs a terminal or an editor refuses without one (exit 2) and names the form that needs none. | run with stdin closed; it must not hang | the bricks' practice; clig.dev |
| A5 | MUST | A brick whose behaviour depends on the current directory takes `-C <dir>`. | `-C` in `--help` | git, wt, bd |
| A6 | SHOULD | The bare program prints the root help on stderr and exits 2. | run with no argument | clap default |

## B. Names

| Id | Level | Rule | Check | From |
|---|---|---|---|---|
| B1 | MUST | Commands and flags are lower-case words joined by hyphens. | pattern over `--help` of every command | the bricks' practice |
| B2 | MUST | One shape per brick. A brick that manages several kinds of thing uses `noun verb` (`agent start`). A brick with one kind uses bare verbs (`land`). Next to `noun verb`, bare verbs are allowed only for what an agent does in every turn (`report`, `send`), and the brick's documentation lists them. A group noun is singular (`agent`, `profile`, `session`). | read the command tree | a recorded decision in one brick; the owner, on a plural group noun |
| B3 | MUST | Shared verbs mean the same thing in every brick: `list`, `show`, `create`, `delete`, `start`, `stop`, `status`, `wait`, `setup`. `ls` and `rm` also work, and help shows both names on one line (`list, ls`). There are no other aliases, with one exception: a brick that people outside the owner's machines already use keeps a renamed command working and documented until its 1.0 (mdmem's `enable` and `disable`). | command tree; `--help` | Rex (`ls, list`), Chow |
| B4 | MUST | These flags keep one meaning wherever they exist: `-h/--help`, `-V/--version`, `-C <dir>`, `--json`, `-q/--quiet`, `-v/--verbose`, `--dry-run`, `--timeout <duration>`, `--all`, `--limit <n>`, `--color <auto|always|never>`, `--skill`. A brick does not need all of them. | flags in `--help` | clig.dev's list, wt, Rex |
| B5 | SHOULD | The object of the verb is a positional argument. Everything else is a flag. Input is flat flags, not a JSON payload. | read usage lines | Mastykarz (measured: a JSON payload costs 4 to 11 times more) |

## C. Output

| Id | Level | Rule | Check | From |
|---|---|---|---|---|
| C1 | MUST | stdout holds the result and nothing else. Progress, warnings and diagnostics go to stderr. | run with stderr discarded and compare | every source |
| C2 | MUST | Text is the default, also when stdout is a pipe. Colour and cursor movement appear only on a terminal, and never when `NO_COLOR` is set or `TERM=dumb`. | pipe the output; search for escape codes | Vercel ("piping changes no mode"), four bricks |
| C3 | MUST | `--json` is accepted on every command that prints a result, anywhere on the line. It prints one JSON object on one line on stdout. Never a bare array. | run every command with `--json`; parse | three bricks; a review of one of them (an empty array cannot say "incomplete") |
| C4 | MUST | Every JSON object starts with `"schema": "<brick>.<command>/<n>"`, for example `"acme.agent.list/1"`. `n` changes only when a field is removed, renamed or changes type. Adding a field changes nothing. A field is always present, `null` when it has no value. | parse; match the pattern | one brick's `<brick>.check/1`; wt (`"schema": 2`) |
| C5 | MUST | A listing is `{"schema": …, "items": […]}`. It adds `"incomplete": true` with the reason when a source did not answer, and `"truncated": true` with the way to get the rest when a limit cut it. | list with a source down; list past the limit | wt (`items`), Vercel, Chow |
| C6 | MUST | A result that leaves something to do names it: `"next": ["<command>", …]` in JSON, and a last text line `→ <command>`. | run the commands that stop midway | two bricks; Vercel (`next`) |
| C7 | SHOULD | One committed shape file per schema id, and a test that compares real output with it. | repository | two bricks' shape tests |
| C8 | SHOULD | A stream (`events`, `--follow`) prints one JSON object per line, each with its `schema`. | run | Rust CLI book, Rex `events` |
| C9 | SHOULD | Output that can grow has a default limit. | list with many items | Chow, Anthropic (tools) |

## D. Errors and exit codes

| Id | Level | Rule | Check | From |
|---|---|---|---|---|
| D1 | MUST | A text error is `<brick>: <cause>` on stderr, followed when there is one by `hint: <the fix, or the command to run>`. Usage errors from the parser have the same form. | provoke a usage error and a not-found error | mdmem's rule (cause, then the fix as an instruction) |
| D2 | MUST | Under `--json` an error is one line on stderr, `{"schema":"<brick>.error/1","error":{"code":"<slug>","message":"…","hint":"…"}}`, and stdout is empty. This holds for usage errors too, so `--json` is recognised before the arguments are parsed. | `--json` with a bad flag; `--json` with a missing object | two bricks; Vercel |
| D3 | MUST | Exit codes: **0** done. **1** failed with no code of its own. **2** usage, nothing done. **3** the thing named does not exist, or the brick is not set up here. **4 to 99** the brick's own, one meaning per number across all its commands. **124** timed out while waiting; the thing waited for may still be running. **130** interrupted. | provoke each | 0, 1, 2: every exit table read; 3 and 124: two bricks; 124: `timeout(1)` |
| D4 | MUST | Every non-zero exit comes with a slug: `error.code`, or `outcome` for a result. The number is never the only carrier. | compare exit status and output | Vercel (detail in `reason`, not in the number) |
| D5 | MUST | A result is not an error. A command that ran and found something negative (regressed, conflict, CI pending, timed out) prints its usual result on stdout with an `outcome`, and exits with that outcome's code. A command that could not do its job prints an error (D1, D2). | run a check that fails and a command that cannot start | three bricks; one prints the result with `timed_out` and exits 124 |
| D6 | MUST | The exit codes come from one enumeration in the code. The same table appears in the root help or in each command's help, and in the skill, and a test compares them. | repository; `--help` | two bricks (one enumeration); the drift found between three hand-kept tables |
| D7 | MUST | A command that gives a verdict (`check`, `doctor`) uses 1 only for the negative verdict. Its other failures have their own codes. | provoke an I/O failure in a check | a collision found in one brick |

Shared error slugs: `usage`, `not-found`, `ambiguous`, `unsupported`, `unreachable`, `refused`, `timeout`, `internal`. A brick adds its own.

## E. Help

| Id | Level | Rule | Check | From |
|---|---|---|---|---|
| E1 | MUST | The root help has one line per command, grouped by who runs it (a person, an agent in a turn, the harness), and fits in about 60 lines. | count lines; read groups | mdmem, Rex |
| E2 | MUST | A command's help says what it does in one paragraph, whether it changes anything, what each flag means with its values, gives at least one example, and lists the exit codes it can return other than 0 and 2. | a test over every command | mdmem (example and "Refuses when:" enforced by a test); clap `after_help` |
| E3 | MUST | The root help ends with: ``Are you an AI? Run `<brick> --skill` unless the skill is already in your context.`` | last line of `--help` | herdr; two bricks |
| E4 | SHOULD | A test parses every example in help with the real parser. | repository | one brick's skill test, applied to help |
| E5 | MUST | Every flag, and every value it accepts, appears in the help of the command that takes it. A test compares the parser's definition with the help. | the test; `--help` of every command | the owner, 2026-12-05: a flag that works and is absent from `setup --help` |

## F. Behaviour

| Id | Level | Rule | Check | From |
|---|---|---|---|---|
| F1 | MUST | Reading changes nothing: `list`, `show`, `status`, `config show`, `--help`, `--version`, `--skill`. A read that must refresh a cache says so in its help. | compare the state directory before and after | found in two bricks' listings |
| F2 | MUST | A command that writes can be repeated. The second run reports `unchanged`; it neither fails nor duplicates. When it cannot be made so, it refuses and says what exists. | run twice | mdmem `enable`, Rex `skill setup` |
| F3 | SHOULD | A command that changes something outside the brick's own state (an agent's settings, git, a remote) has `--dry-run`, which prints what would change. | `--help` | clig.dev, Vercel, Rex |
| F4 | MUST | A command that can wait more than about ten seconds has `--timeout`, prints a progress line on stderr from time to time, and on timeout exits 124 with the result so far. | run with a short timeout | two bricks; a silent wait found in a third |
| F5 | MUST | `status` is a cheap probe. It says whether the brick is set up here and what it sees, and exits 0 or 3. | run inside and outside a project | three bricks |
| F6 | SHOULD | A brick with configuration has `config show`, which prints each effective value and where it came from. Files are in `~/.config/<brick>/`, variables are `<BRICK>_*`, and flags win over variables, which win over the project file, which wins over the user file. | run | one brick; clig.dev |
| F7 | MUST | Nothing depends on detecting an agent (`AI_AGENT`, `CLAUDECODE`). An agent gets `--json` by asking for it. | search the source | no ratified variable; detection must stay cosmetic (agents.md issue #136) |

## G. What an agent is given

The design is in [`skill-in-cli.md`](skill-in-cli.md). The rules:

| Id | Level | Rule | Check |
|---|---|---|---|
| G1 | MUST | `--skill` prints a complete `SKILL.md` (frontmatter with `name` equal to the brick and a `description`), exits 0, and works in an empty directory. A brick with more guides prints them with `--skill <topic>` and `--skill <topic> <file>`, and lists them with `--skill list`. | run in an empty directory; parse the frontmatter |
| G2 | MUST | The skill is compiled into the binary. A test checks that every command and flag it names exists and that every `<brick> …` code span parses. | repository |
| G3 | MUST | `setup <agent>…` installs the skill stub and the hooks for the agents named, separated by spaces: `claude`, `codex`, `bob` (`setup claude codex`). There is no comma list and no `all`. With no agent named, `setup`, `setup --remove` and `setup --dry-run` exit 2 (usage) and the message lists the agents found: `name the agents: setup claude codex bob (found: claude, codex)`. For `--remove`, an agent is found when something of the brick's is installed for it. `setup --check` with no agent named reports every agent found. Flags: `--check` (report only; exit 0 when all is current, else 1), `--remove` (take out what `setup` installed for the agents named and nothing else: what belongs to one agent goes with that agent, and what all agents share goes with the last of them), `--dry-run`, `--project` (this repository instead of the account), `--snippet` (G5), and `--mcp` in a brick that has an MCP server. It reports `created`, `updated`, `unchanged` or `unsupported` per agent, and touches nothing else in the agent's files. | run with no agent: exit 2; run with `--dry-run`; run twice; `setup --help` shows every flag |
| G4 | MUST | A session-start note exists only where the session has facts the agent cannot find otherwise. It is ten lines at most and ends with the pointer to `--skill`. | run the hook command; count |
| G5 | MUST | `setup --snippet` prints the line to put in a repository's `AGENTS.md`, and changes nothing. | run |
| G6 | SHOULD | `--contract` prints the brick's contract as JSON: version and commit, commands with their flags, whether each writes, schema ids, exit codes, and skills. | run; parse |

## H. Getting the program

| Id | Level | Rule | Check |
|---|---|---|---|
| H1 | MUST | The README gives one install command and one update command. What agents run is a released or `stable` build, never the working tree under development. | README; `--version` against the source |
| H2 | SHOULD | `--help` and `--version` answer in under 100 ms. | time them. Today: about 60 to 90 ms for the Rust bricks and 140 to 190 ms for the TypeScript ones, measured here with about 40 ms of overhead in the measurement. |
| H3 | MAY | Shell completions. No agent needs them. | |

## What the convention leaves out, on purpose

- **JSON when piped, or when an agent is detected.** Ramp, cli-printing-press and Supabase do it. Vercel does not, and no independent measurement shows that JSON serves an agent better than short text. Four bricks already use an explicit `--json`.
- **Field selection** (`gh --json a,b`). It pays for large objects. The bricks' objects are small. C9 covers size.
- **A `doctor` command.** Only one source asks for it. `status` and `setup --check` cover the bricks' needs; mdmem keeps its `doctor`.
- **A shared table for exit codes 4 and above.** No two tools agree on it (the web notes have the table), and each brick's reasons to stop are its own.

## The two implementations

The rule is the same; the mechanism differs. [`rust.md`](rust.md) and [`typescript.md`](typescript.md) describe each mechanism for its stack.

| Mechanism | Rust | TypeScript |
|---|---|---|
| Parser | clap 4 derive | one table of verbs that produces the commands; whichever parser is used, an unknown flag must fail (A3) |
| Entry point | `run(args, env, out, err)` returning the exit code, called in-process by tests | one `runCommand` function; tests start the real binary in a temporary state directory |
| Errors | one enum where each variant has an exit code, a slug and a hint | a typed refusal caught once per surface, carrying the slug and the exit code |
| Output | one module that writes text or JSON | one module (emit, result, failure, flush, exit) |
| Parser errors in the same form | clap's errors converted to the brick's text and JSON forms | the parser's errors caught and rewritten in the brick's forms |
| Exit codes in help | clap `after_help`, generated from the enum | the help renderer, from the same table as the code |
| Help rules tested | a test over every command | a test over every command (example, "Refuses when:") |
| JSON shapes tested | committed shape files and snapshots | an envelope check on real output |
| Skill in the binary | `include_str!` and a test that parses its code spans | text import, byte-identity test and size budget |
| Build identity | a build script that passes the commit and date to the compiler | a value defined at build time |
| Lints | no `print`, `exit` or `unwrap` outside the output module | the same rule for `console.log` and `process.exit` |

These stay per brick for now. The owner decided on 2026-12-05 to extract a Rust crate and a TypeScript package when the ticket brick is built, with that brick as their first user.

## Checking a brick

Three levels, cheapest first:

1. **By probing the binary.** A1 to A6, B1, B4, C1 to C5, D1 to D4, E1, E3, F1, F5, G1, G4, H2 can be checked from outside with no knowledge of the stack. This is what the kit's verifier does (`tools/verify`).
2. **By tests in the repository.** C7, D6, E2, E4, G2 are tests each brick owns.
3. **By review.** B2, B3, C6, D5, F2 to F4 need a reader. The `design-cli` skill is for that reader.
