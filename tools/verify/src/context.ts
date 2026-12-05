import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CommandEntry, FlagEntry } from "./help";
import { parseCommands, parseFlags } from "./help";
import { run, runPty } from "./run";
import type { Config, PtyResult, RunResult } from "./types";

/** Where a probe runs: the verifier's current directory, or a fresh empty one. */
export type Where = "here" | "empty";

export type ProbeOptions = {
  where?: Where;
  /** Variables to set (a string) or remove (undefined) on top of the base environment. */
  env?: Record<string, string | undefined>;
  /** Run again even when the same probe already ran. */
  fresh?: boolean;
};

export type HelpPage = {
  /** The command words, `[]` for the root. */
  path: string[];
  /** `<path> --help`, run in an empty directory. */
  result: RunResult;
  commands: CommandEntry[];
  flags: FlagEntry[];
};

const MAX_DEPTH = 3;
const MAX_PAGES = 80;

/**
 * Variables removed from every probe's environment, so that colour is never
 * forced or turned off from outside. `TERM` is set to a colour terminal, so a
 * command that colours piped output is caught.
 */
const COLOUR_VARS = ["NO_COLOR", "FORCE_COLOR", "CLICOLOR", "CLICOLOR_FORCE"];

export class Ctx {
  readonly emptyDir: string;
  readonly here: string;
  private readonly baseEnv: Record<string, string>;
  private readonly cache = new Map<string, Promise<RunResult>>();
  private readonly ptyCache = new Map<string, Promise<PtyResult>>();
  private tree?: Promise<HelpPage[]>;

  constructor(readonly config: Config, env: Record<string, string | undefined> = process.env) {
    this.emptyDir = mkdtempSync(join(tmpdir(), "verify-empty-"));
    this.here = process.cwd();
    const base: Record<string, string> = {};
    for (const [k, v] of Object.entries(env)) if (v !== undefined && !COLOUR_VARS.includes(k)) base[k] = v;
    base.TERM = "xterm-256color";
    this.baseEnv = base;
  }

  get brick(): string {
    return this.config.brick;
  }

  dispose(): void {
    rmSync(this.emptyDir, { recursive: true, force: true });
  }

  private env(over: Record<string, string | undefined> = {}): Record<string, string> {
    const env = { ...this.baseEnv };
    for (const [k, v] of Object.entries(over)) {
      if (v === undefined) delete env[k];
      else env[k] = v;
    }
    return env;
  }

  private cwd(where: Where = "here"): string {
    return where === "empty" ? this.emptyDir : this.here;
  }

  /** Runs the brick with `args`. The same probe runs once unless `fresh` is set. */
  run(args: string[], opts: ProbeOptions = {}): Promise<RunResult> {
    const key = JSON.stringify([args, opts.where ?? "here", opts.env ?? {}]);
    if (!opts.fresh) {
      const hit = this.cache.get(key);
      if (hit) return hit;
    }
    const p = run([...this.config.cmd, ...args], {
      cwd: this.cwd(opts.where),
      env: this.env(opts.env),
      timeoutMs: this.config.timeoutMs,
    });
    this.cache.set(key, p);
    return p;
  }

  /** Runs the brick with `args` under a pseudo-terminal. */
  pty(args: string[], opts: ProbeOptions = {}): Promise<PtyResult> {
    const key = JSON.stringify([args, opts.where ?? "here", opts.env ?? {}]);
    const hit = this.ptyCache.get(key);
    if (hit) return hit;
    const p = runPty([...this.config.cmd, ...args], {
      cwd: this.cwd(opts.where),
      env: this.env(opts.env),
      timeoutMs: this.config.timeoutMs,
    });
    this.ptyCache.set(key, p);
    return p;
  }

  /** The command line as a person would type it, for evidence. */
  show(args: string[]): string {
    return [this.brick, ...args].map(a => (/^[\w@%+=:,./<>-]+$/.test(a) ? a : JSON.stringify(a))).join(" ");
  }

  /**
   * The command tree, read from `--help` alone: the root page, then
   * `<command> --help` for every command it lists, to a depth of three.
   * Every page runs in an empty directory. This runs nothing but `--help`.
   */
  helpTree(): Promise<HelpPage[]> {
    this.tree ??= this.discover();
    return this.tree;
  }

  private async discover(): Promise<HelpPage[]> {
    const pages: HelpPage[] = [];
    const queue: string[][] = [[]];
    const seen = new Set<string>();
    while (queue.length > 0 && pages.length < MAX_PAGES) {
      const path = queue.shift()!;
      const key = path.join(" ");
      if (seen.has(key)) continue;
      seen.add(key);
      const result = await this.run([...path, "--help"], { where: "empty" });
      const ok = result.exitCode === 0 && result.stdout.trim() !== "";
      const parentText = pages.find(p => p.path.join(" ") === path.slice(0, -1).join(" "))?.result.stdout;
      // A parser that ignores the command word prints its parent's help again: do not descend.
      const repeatsParent = path.length > 0 && result.stdout === parentText;
      const commands = ok && !repeatsParent ? parseCommands(result.stdout) : [];
      const flags = ok ? parseFlags(result.stdout) : [];
      pages.push({ path, result, commands, flags });
      if (path.length < MAX_DEPTH) for (const c of commands) queue.push([...path, c.name]);
    }
    return pages;
  }

  /** The longest leading part of `args` that is a command of the tree, or null when the tree does not know it. */
  async commandPath(args: string[]): Promise<string[] | null> {
    const known = new Set((await this.helpTree()).map(p => p.path.join(" ")));
    for (let n = args.length; n > 0; n--) {
      if (known.has(args.slice(0, n).join(" "))) return args.slice(0, n);
    }
    return null;
  }

  /**
   * The command that a command line runs, as words joined by one space, with
   * aliases replaced by the name (`agent ls --json` gives `agent list`).
   * Follows the help tree; when the tree does not know the first word, the
   * words before the first flag are kept as they are. `""` is the root.
   */
  async commandOf(args: string[]): Promise<string> {
    const pages = await this.helpTree();
    const start = args.findIndex(a => !a.startsWith("-"));
    const rest = start === -1 ? [] : args.slice(start);
    const end = rest.findIndex(a => a.startsWith("-"));
    const leading = end === -1 ? rest : rest.slice(0, end);
    const path: string[] = [];
    let page: HelpPage | undefined = pages[0];
    for (const w of args.filter(a => !a.startsWith("-"))) {
      const hit = page?.commands.find(c => c.name === w || c.aliases.includes(w));
      if (!hit) break;
      path.push(hit.name);
      page = pages.find(p => p.path.join(" ") === path.join(" "));
    }
    return (path.length > 0 ? path : leading).join(" ");
  }

  /**
   * The commands that the unknown-flag and closed-stdin probes may run: the
   * configured read commands, and every command of the tree only when the
   * config sets `probeAllCommands`.
   */
  async probeTargets(extra: (string[] | undefined)[] = []): Promise<string[][]> {
    const list: string[][] = [...this.config.reads, ...extra.filter((x): x is string[] => !!x)];
    if (this.config.probeAllCommands) for (const p of await this.helpTree()) if (p.path.length > 0) list.push(p.path);
    const seen = new Set<string>();
    return list.filter(t => {
      const k = JSON.stringify(t);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
}
