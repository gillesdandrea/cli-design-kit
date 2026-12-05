# Contributing

## Repository layout

- `skills/design-cli/`: the skill. `SKILL.md` says how to work; `references/` holds the convention and the notes it points to.
- `tools/design-cli-verify/`: the verifier. One rule per file under `src/rules/`, registered in `src/verify.ts`.
- `docs/`: prior art and its sources.
- `.claude-plugin/`: the plugin and marketplace manifests for Claude Code.
- `.agents/skills/`, linked from `.claude/skills/`: the two writing skills used in this repository.

## Changing the convention

`skills/design-cli/references/convention.md` is the single source for the rules. A rule keeps its id for life. A change to a rule's text or level is the owner's decision.

A change to a rule that the verifier probes comes with the change to its rule file, in the same commit.

## Writing

- Use the `writing-for-agents` skill for `SKILL.md` and anything else agents read.
- Use the `write-better` skill for the README, the docs, help text and beads.

## Local checks

```sh
cd tools/design-cli-verify
bun install
bun test
```

CI runs the same tests on every push to `main` and on pull requests.

## Adding a verifier rule

A rule is one file under `src/rules/` that exports a `Rule` (see `src/types.ts`), registered in `src/verify.ts`. A rule probes the built binary: it runs it and reads stdout, stderr and the exit code. It never reads the tool's source, so the same rule checks a Rust tool and a TypeScript one.

## Commits

- Add a `Co-Authored-By:` trailer when an AI agent did meaningful work.
- A version bump in `package.json`, `plugin.json` or `marketplace.json` is its own commit.
- Work is tracked in beads with the `cdk` prefix (`bd ready`).
