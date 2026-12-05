# The TypeScript implementation

How a TypeScript brick meets [`convention.md`](convention.md), one mechanism at a time. The runtime is bun or node. Each mechanism names the rules it serves and the test that holds it.

Before copying a mechanism, look for it in a sibling brick of the same stack: existing code that passes its tests is a better model than this note. Keep the brick's own names.

## One table of verbs

The commands come from one table, not from scattered handlers. Each entry gives the command path, its summary, whether it writes, its flags with their types and accepted values (a zod schema or an equivalent), its example, and the exit codes it can return.

The parser, the help renderer, the `--contract` output (G6), the MCP tool list when there is one, and the tests all read that table. A flag that is in the table and missing from the help cannot happen (E5).

## Parser

Whichever parser is used, three behaviours are required and tested:

- **An unknown flag fails with exit 2** (A3). A permissive parser that ignores unknown flags breaks A3 silently. Run every command with `--no-such-flag` in a test.
- **`--json` works anywhere on the line** (C3), before or after the command.
- **`--skill` takes zero, one or two values** (G1).

`ls` and `rm` are entries in the table that point to `list` and `delete`, and the help prints both names on one line (B3).

## Entry point

One `runCommand(argv, env)` function resolves the command, runs it and returns the exit code. The file that the binary starts does nothing else than call it and exit.

Tests start the real binary in a temporary state directory and assert on stdout, stderr and the exit code. A test that imports a handler directly does not see what the parser and the output module do.

## Errors

One error class for refusals, thrown anywhere and caught once in `runCommand` (D1 to D4). It carries the slug, the message, the hint and the exit code.

```ts
export class Refusal extends Error {
  constructor(
    readonly code: Slug,          // "usage" | "not-found" | "timeout" | …
    message: string,
    readonly hint?: string,
  ) { super(message); }
  get exit(): number { return EXIT[this.code]; }
}
```

`EXIT` is the one table of exit codes (D3, D6). The help's exit table, the skill's table and the tests read it. A test compares the three.

The parser's own errors are caught in the same place and rewritten as a `usage` refusal, so a usage error has the brick's text form and, under `--json`, its JSON form (D2). The parser's wording must not reach the caller unchanged.

An unexpected exception is an `internal` error with exit 1. Its stack goes to stderr only with `--verbose`.

A negative result is not a refusal (D5). The command returns its result with an `outcome`, and the outcome maps to its exit code through `EXIT`.

## Output

One module owns stdout and stderr (C1 to C6): `emit` for a result, `failure` for an error, `progress` for stderr lines, `flush` and `exit`.

- A result is an object whose first key is `schema` (C4). A field with no value is `null`, never absent.
- A listing is `{schema, items, incomplete}` plus `truncated` when a limit cut it (C5).
- Colour is decided once in this module: a terminal on stdout, `NO_COLOR` unset, `TERM` not `dumb`, and `--color` (C2).
- Flush before exiting. `process.exit` right after a large write to a pipe can cut the output.
- A lint forbids `console.log`, `console.error` and `process.exit` outside this module and the entry file.

## Help

The help renderer reads the verb table (E1, E2, E5):

- the root help groups commands by who runs them and ends with the E3 sentence;
- a command's help has its paragraph, whether it changes anything, each flag with its values, its example, and its exit codes other than 0 and 2.

Help goes to stdout with exit 0 for `--help` and `-h`, and to stderr with exit 2 for the bare program (A1, A6).

One test walks every command: an example is present, every flag and value of the table appears in the help, and every example parses with the real parser (E4).

## JSON shapes

One schema per schema id (the zod schema of the result, or a committed shape file), and a test that validates real output against it (C7). Removing, renaming or retyping a field bumps `n` in the schema id (C4).

## Skill in the binary

The skill is a markdown file imported as text, so the compiled binary holds it (G1, G2). Tests:

- `--skill` prints the file byte for byte, in an empty directory, with exit 0;
- every `` `<brick> …` `` code span in the skill parses with the real parser;
- the skill fits its budget (150 lines, 8 KB).

## Build identity

The build defines the version, the commit and the build date as constants (`--define` in bun's bundler, or a generated module). `--version` and `-V` print `<name> <semver> (<commit> <build date>)` (A2). A version read from `package.json` at run time does not identify a compiled binary.

## Start-up time

H2 asks for `--help` and `--version` under 100 ms. Answer both before importing anything heavy: resolve the command first, then import its handler.
