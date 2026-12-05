# The Rust implementation

How a Rust brick meets [`convention.md`](convention.md), one mechanism at a time. The stack is clap 4 with derive. Each mechanism names the rules it serves and the test that holds it.

Before copying a mechanism, look for it in a sibling brick of the same stack: existing code that passes its tests is a better model than this note. Keep the brick's own names.

## Entry point

`main` does three things: collect the arguments and the environment, call `run(args, env, out, err) -> ExitCode`, and exit with the code. `run` writes only to the `out` and `err` it was given.

Tests call `run` in-process with buffers, so a test can assert on stdout, stderr and the exit code of any command line without starting a process.

## Parser

- Define the tree with `#[derive(Parser)]` and `#[derive(Subcommand)]`. A group noun is an enum variant that holds a nested `Subcommand` (B2).
- Define a flag that works anywhere on the line once, on the root, with `global = true`: `--json`, `-C`, `--color` (B4, C3). clap propagates a global argument to every subcommand.
- Parse with `try_parse_from`, never `parse`. `parse` prints and exits by itself, in clap's wording and with clap's codes. `try_parse_from` returns a `clap::Error`, whose `kind()` tells help and version requests (`ErrorKind::DisplayHelp`, `ErrorKind::DisplayVersion`) from real usage errors.
- Give `ls` and `rm` as visible aliases of `list` and `delete` (B3). Read the generated help: B3 wants both names on one line.
- `--skill [<topic> [<file>]]` is one flag with `num_args(0..=2)` (G1). It needs no subcommand.

## Parser errors in the brick's form

clap's errors are converted in one function (A3, D1, D2):

| `err.kind()` | Output | Exit |
|---|---|---|
| `DisplayHelp`, `DisplayVersion` | `err.render()` on stdout | 0 |
| `DisplayHelpOnMissingArgumentOrSubcommand` (the bare program, with `arg_required_else_help`) | the help on stderr | 2 (A6) |
| anything else | `<brick>: <cause>` and `hint: …` on stderr, or the JSON error line | 2 |

`--json` must be known before parsing succeeds, because a usage error under `--json` is a JSON line (D2). Scan the raw arguments for `--json` before calling the parser.

For the hint, clap's own suggestion ("a similar argument exists") is in the rendered error. Keep it, and add ``See `<brick> <command> --help` ``.

## Errors

One enum for the whole brick. Each variant gives three things through methods: its exit code, its slug and its hint (D1 to D4).

```rust
pub enum Error {
    Usage { message: String, hint: Option<String> },
    NotFound { what: String, hint: Option<String> },
    Timeout { waited: Duration },
    // the brick's own, 4 to 99
}

impl Error {
    pub fn exit_code(&self) -> ExitCode { … }   // from the Exit enum below
    pub fn slug(&self) -> &'static str { … }    // "usage", "not-found", "timeout", …
    pub fn hint(&self) -> Option<&str> { … }
}
```

The exit codes are a second enum, `Exit`, with one variant per number (D3, D6). The help's exit table, the skill's table and the tests all read that enum. A test compares the three.

A negative result is not an `Error` (D5). `check` finding a regression returns `Ok(Report { outcome: Regressed, … })`, and the outcome maps to its exit code through the same `Exit` enum.

## Output

One module owns stdout and stderr (C1 to C6). Commands return a value; the module prints it as text or as JSON.

- Each result type implements `Serialize` and carries its schema id as its first field (C4). An `Option` field serialises as `null`, never skipped.
- A listing is a struct with `schema`, `items`, `incomplete` and, when a limit cut it, `truncated` (C5).
- Colour goes through the module, which decides once: a terminal on stdout, `NO_COLOR` unset, `TERM` not `dumb`, and `--color` (C2).
- A lint forbids `print!`, `println!`, `eprintln!`, `std::process::exit` and `unwrap` outside this module and `main` (`clippy::print_stdout`, `clippy::print_stderr`, `clippy::exit`, `clippy::unwrap_used`).

## Help

- The exit table is generated from the `Exit` enum into `after_help` on the root or on each command (D6, E2).
- Each command's `after_help` holds its example and the codes it can return other than 0 and 2 (E2).
- The root help's last line is the E3 sentence, from `after_help`.
- One test walks every command of the tree and asserts: an example is present, every flag and every accepted value appears in the help (E5), and every example parses with the real parser (E4).

## JSON shapes

One committed shape file per schema id, and a test that compares real output with it (C7). A field added to the output changes the shape file in the same commit; a field removed, renamed or retyped also bumps `n` in the schema id (C4).

## Skill in the binary

`include_str!("skill.md")` (G1, G2). Tests:

- `--skill` prints the file byte for byte, in an empty directory, with exit 0.
- Every `` `<brick> …` `` code span in the skill parses with `try_parse_from`.
- The skill fits its budget (150 lines, 8 KB).

## Build identity

A `build.rs` reads the commit and the build date and passes them with `cargo:rustc-env`. `--version` and `-V` print `<name> <semver> (<commit> <build date>)` (A2). Give clap the part after the name as its `version` string, and assert the printed line in a test.

## What clap does not give

- **Exit 2 for every usage error in the brick's wording.** clap exits 2 by itself, but with its own text and no `hint:` line. The conversion above is needed.
- **`--json` recognised when parsing fails.** The scan above is needed.
- **Help that lists exit codes.** `after_help` is needed.
