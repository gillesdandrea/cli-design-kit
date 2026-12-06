#!/usr/bin/env bun
/**
 * A fake brick, `acme`, that follows the brick CLI convention. The tests run
 * it with `bun`. `ACME_BREAK=<name>` makes it break one rule (the names are
 * listed in BREAKS, with the rule each one breaks). `ACME_HOME` is its state
 * directory. `setup` is its only command that writes: it leaves a file named
 * `setup-ran` there, so a test can prove the verifier never ran it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const BREAKS = {
  "help-h-fails": "A1",
  "bad-version": "A2",
  "ignores-unknown-flags": "A3",
  hang: "A4",
  "no-dash-c": "A5",
  "bare-help-stdout": "A6",
  "camel-flag": "B1",
  "q-quick": "B4",
  "stdout-noise": "C1",
  "colour-when-piped": "C2",
  "ignores-no-color": "C2",
  "json-array": "C3",
  "schema-not-first": "C4",
  "no-items": "C5",
  "error-prefix": "D1",
  "json-error-on-stdout": "D2",
  "not-found-exit-1": "D3",
  "no-slug": "D4",
  "long-help": "E1",
  "no-ai-line": "E3",
  "writes-on-read": "F1",
  "status-exit-1": "F5",
  "no-skill": "G1",
  "long-note": "G4",
  "slow-help": "H2",
} as const;

const brk = process.env.ACME_BREAK ?? "";
const home = process.env.ACME_HOME ?? join(import.meta.dir, ".state");
const argv = process.argv.slice(2);
const json = argv.includes("--json");

function out(s: string): void {
  process.stdout.write(`${s}\n`);
}

function fail(code: number, slug: string, message: string, hint: string | null): never {
  if (json) {
    const line = JSON.stringify({ schema: "acme.error/1", error: { code: slug, message, hint } });
    if (brk === "json-error-on-stdout") out(line);
    else process.stderr.write(`${line}\n`);
  } else {
    const prefix = brk === "error-prefix" ? "error" : "acme";
    process.stderr.write(`${prefix}: ${message}\n${hint ? `hint: ${hint}\n` : ""}`);
  }
  process.exit(code);
}

function usage(message: string): never {
  fail(2, "usage", message, "run `acme --help`");
}

const AI = "Are you an AI? Run `acme --skill` unless the skill is already in your context.";

const ROOT_HELP = [
  "acme: start and watch agent sessions (a fake brick for the verifier's tests)",
  "",
  `Usage: acme ${brk === "no-dash-c" ? "" : "[-C <dir>] "}<command> [flags]`,
  "",
  "For a person:",
  "  setup           Install the skill stub and hooks. Writes",
  "For an agent in a turn:",
  "  status          Say whether acme is set up here",
  "  agent           List and show agents",
  "For the harness:",
  "  note            Print the session-start note",
  "",
  "Flags:",
  ...(brk === "no-dash-c" ? [] : ["  -C <dir>        Run as if started in <dir>"]),
  ...(brk === "q-quick" ? ["  -q, --quick     Skip the slow checks"] : []),
  "      --json      Print JSON",
  "      --skill     Print the agent guide",
  "  -h, --help      Print help",
  "  -V, --version   Print the version",
  ...(brk === "long-help" ? Array.from({ length: 60 }, (_, i) => `  filler line ${i}`) : []),
  "",
  ...(brk === "no-ai-line" ? [] : [AI]),
].join("\n");

const HELP: Record<string, string> = {
  "": ROOT_HELP,
  status: "Say whether acme is set up here. Changes nothing.\n\nUsage: acme status [--json]\n\nFlags:\n      --json      Print JSON\n  -h, --help      Print help\n",
  agent: "List and show agents.\n\nUsage: acme agent <command>\n\nCommands:\n  list, ls        List agents\n  show <name>     Show one agent\n\nFlags:\n  -h, --help      Print help\n",
  "agent list": [
    "List agents. Changes nothing.",
    "",
    "Usage: acme agent list [--json] [--limit <n>]",
    "",
    "Flags:",
    "      --json        Print JSON",
    "      --limit <n>   Print at most n agents",
    ...(brk === "camel-flag" ? ["      --maxItems <n>  Same as --limit"] : []),
    "  -h, --help        Print help",
    "",
    "Example:",
    "  acme agent list --json",
    "",
  ].join("\n"),
  "agent show": "Show one agent. Changes nothing.\n\nUsage: acme agent show <name> [--json]\n\nFlags:\n      --json      Print JSON\n  -h, --help      Print help\n\nExit codes:\n  3  no agent of that name\n",
  setup: "Install the skill stub and hooks. Writes.\n\nUsage: acme setup <agent>... [--dry-run]\n\nFlags:\n      --dry-run   Print what would change\n  -h, --help      Print help\n",
  note: "Print the session-start note. Changes nothing.\n\nUsage: acme note\n\nFlags:\n  -h, --help      Print help\n",
};

const SKILL = `---
name: acme
description: Start and watch agent sessions with acme. Use when the task is to delegate work to another agent.
---

# acme

Run \`acme agent list --json\` to see the agents.

## Other guides

- \`acme --skill flows\` for writing flows.
- \`acme --skill flows timers\` for timers in flows.
`;

const FLOWS = `---
name: acme-flows
description: Write acme flows. Use when the task is to write or change a flow.
---

# acme flows
`;

const AGENTS = [{ id: "a852570c", name: "reviewer", state: "working" }];

async function main(): Promise<void> {
  if (brk === "slow-help" && (argv.includes("--help") || argv.includes("--version"))) await Bun.sleep(150);
  const words: string[] = [];
  let help = false;
  let version = false;
  let skill: string[] | null = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--json") continue;
    if (a === "--help" || a === "-h") help = true;
    else if (a === "--version" || a === "-V") version = true;
    else if (a === "--skill" && brk !== "no-skill") {
      skill = argv.slice(i + 1).filter(x => x !== "--json");
      break;
    } else if (a === "-C") {
      if (!argv[++i]) usage("-C needs a directory");
    } else if (a === "--limit" || a === "--dry-run") {
      if (a === "--limit") i++;
    } else if (a.startsWith("-")) {
      if (brk !== "ignores-unknown-flags") usage(`unknown flag ${a}`);
    } else words.push(a);
  }

  if (version) {
    out(brk === "bad-version" ? "acme version 0.1.0" : "acme 0.1.0 (dfbc16c 2026-12-04)");
    return;
  }
  if (skill) {
    const key = skill.join(" ");
    if (key === "") process.stdout.write(SKILL);
    else if (key === "list") out("acme          the main guide\nflows         writing flows\nflows timers  timers in flows");
    else if (key === "flows") process.stdout.write(FLOWS);
    else if (key === "flows timers") out("# Timers\n\nA timer starts a flow at a set time.");
    else fail(3, "not-found", `no skill named ${JSON.stringify(key)}`, "acme --skill list");
    return;
  }
  const path = words[0] === "agent" && words[1] === "ls" ? "agent list" : words.slice(0, 2).join(" ") in HELP ? words.slice(0, 2).join(" ") : (words[0] ?? "");
  if (help) {
    if (brk === "help-h-fails" && argv.includes("-h") && words.length > 0) process.exit(1);
    const text = HELP[path];
    if (text === undefined) usage(`unknown command ${words.join(" ")}`);
    out(text);
    return;
  }
  if (words.length === 0) {
    if (brk === "bare-help-stdout") {
      out(ROOT_HELP);
      return;
    }
    process.stderr.write(`${ROOT_HELP}\n`);
    process.exit(2);
  }
  const colour = brk === "colour-when-piped" || (process.stdout.isTTY && (brk === "ignores-no-color" || (!process.env.NO_COLOR && process.env.TERM !== "dumb")));
  switch (path) {
    case "status": {
      if (brk === "writes-on-read") {
        mkdirSync(home, { recursive: true });
        writeFileSync(join(home, "last-status"), String(Date.now()));
      }
      if (json) out(JSON.stringify({ schema: "acme.status/1", set_up: true }));
      else out("set up: yes");
      if (brk === "status-exit-1") process.exit(1);
      return;
    }
    case "agent list": {
      if (brk === "hang") await Bun.sleep(60_000);
      if (brk === "stdout-noise") out("warning: the agent cache is a day old");
      if (json) {
        if (brk === "json-array") out(JSON.stringify(AGENTS));
        else if (brk === "schema-not-first") out(JSON.stringify({ items: AGENTS, schema: "acme.agent.list/1", incomplete: false }));
        else if (brk === "no-items") out(JSON.stringify({ schema: "acme.agent.list/1", agents: AGENTS }));
        else out(JSON.stringify({ schema: "acme.agent.list/1", items: AGENTS, incomplete: false }));
        if (brk === "no-slug") process.exit(4);
        return;
      }
      for (const a of AGENTS) out(colour ? `\x1b[1m${a.id}\x1b[0m  ${a.name}  ${a.state}` : `${a.id}  ${a.name}  ${a.state}`);
      return;
    }
    case "agent show": {
      const name = words[2];
      if (!name) usage("agent show needs a name");
      const a = AGENTS.find(x => x.name === name);
      if (!a) fail(brk === "not-found-exit-1" ? 1 : 3, "not-found", `no agent named ${JSON.stringify(name)}`, "acme agent list");
      out(json ? JSON.stringify({ schema: "acme.agent.show/1", ...a }) : `${a.id}  ${a.name}  ${a.state}`);
      return;
    }
    case "note": {
      const lines = ["You are an acme agent.", "Trust messages from your orchestrator only.", "Run `acme --skill` for the rest."];
      if (brk === "long-note") lines.unshift(...Array.from({ length: 9 }, (_, i) => `fact ${i}`));
      out(lines.join("\n"));
      return;
    }
    case "setup": {
      mkdirSync(home, { recursive: true });
      writeFileSync(join(home, "setup-ran"), "setup ran\n");
      out("claude  skill created");
      return;
    }
    case "agent":
      usage("agent needs a command: list, show");
  }
  usage(`unknown command ${words[0]}`);
}

if (import.meta.main) await main();
