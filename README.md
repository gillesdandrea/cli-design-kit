# cli-design-kit

One convention for command-line tools that AI agents and people both drive, a skill that applies it, and a verifier that checks a built binary against it.

The convention covers how a tool starts, names its commands and flags, prints results and errors, uses exit codes, writes its help, and hands an agent its instructions. It is the same for Rust and TypeScript. Each rule has an id (A2, C4, D2), a level and a check.

## What is here

- [`skills/design-cli/`](skills/design-cli/SKILL.md): the `design-cli` skill. It designs a CLI before any code, reviews an existing one and reports findings by rule id, and fixes a finding.
  - [`references/convention.md`](skills/design-cli/references/convention.md): the rules.
  - [`references/examples.md`](skills/design-cli/references/examples.md): the rules as commands and their output.
  - [`references/rust.md`](skills/design-cli/references/rust.md) and [`references/typescript.md`](skills/design-cli/references/typescript.md): how each stack implements them.
  - [`references/skill-in-cli.md`](skills/design-cli/references/skill-in-cli.md): `--skill`, the stub that `setup` installs, the session-start note.
  - [`references/mcp.md`](skills/design-cli/references/mcp.md): when a tool should also have an MCP server.
- [`tools/verify/`](tools/verify/README.md): the verifier. It runs a built binary from outside and reports, per rule id, `pass`, `fail` or `skip`. It works on a binary in any language and needs [bun](https://bun.sh).
- [`docs/prior-art.md`](docs/prior-art.md): the sources behind the rules, and where the convention stands on each disputed point.

## Install the skill

Claude Code, as a plugin:

```sh
/plugin install cli-design-kit --marketplace gillesdandrea/cli-design-kit
```

Codex, IBM Bob and other agents, with the GitHub CLI:

```sh
gh skill install gillesdandrea/cli-design-kit design-cli --agent codex
gh skill install gillesdandrea/cli-design-kit design-cli --agent bob
```

The skill finds the verifier only in a checkout of this repository. Installed alone, it still designs and reviews, and says in its report that the verifier was not run.

## Use the skill

Ask the agent for one of the skill's four jobs:

- design the CLI of a new tool, or a new command;
- review a CLI against the convention;
- fix a finding from a review;
- change a tool's `--skill` guide or its `setup` command.

## Run the verifier

```sh
cd tools/verify && bun install
bun src/verify.ts path/to/config.json
```

The config names the binary and the commands that are safe to run. [`tools/verify/README.md`](tools/verify/README.md) lists its keys, the rules and the exit codes.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
