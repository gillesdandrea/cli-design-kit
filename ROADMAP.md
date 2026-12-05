# Roadmap

## Open

- **The verifier on the convention's rule ids.** The verifier in `tools/design-cli-verify/` still checks an older rule set. Its replacement probes the rules of `convention.md` that can be checked from outside a binary, and runs commands under a terminal.
- **Skill checks fed by `--contract`.** Rule G6 lets a tool print its commands and flags as JSON. With it, the verifier can check that every command and flag a tool's skill names exists, in any language.

## Considered, not committed

- **A shared library per stack.** A Rust crate and a TypeScript package for the error enumeration, the output module and the help tests. The owner decided on 2026-12-05 to extract them when the ticket brick is built, with that brick as their first user.
