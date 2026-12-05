import type { PtyResult, RunResult } from "./types";

export type SpawnOptions = {
  cwd: string;
  env: Record<string, string>;
  timeoutMs: number;
};

/** How long to wait for output still in flight after the process has exited. */
const GRACE_MS = 1000;

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, Bun.sleep(ms).then(() => fallback)]);
}

/**
 * Runs a command with no shell, stdin closed (it reads end of file at once),
 * stdout and stderr captured. A command still running after `timeoutMs` is
 * killed and reported with `timedOut: true`: the flag is set by the timer
 * itself, because `proc.exited` resolves normally after a kill.
 */
export async function run(cmd: string[], opts: SpawnOptions): Promise<RunResult> {
  const start = performance.now();
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">;
  try {
    proc = Bun.spawn(cmd, {
      cwd: opts.cwd,
      env: opts.env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
  } catch (e) {
    return { exitCode: null, signal: null, stdout: "", stderr: "", timedOut: false, durationMs: 0, error: (e as Error).message };
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    proc.kill("SIGKILL");
  }, opts.timeoutMs);
  const stdout = new Response(proc.stdout).text();
  const stderr = new Response(proc.stderr).text();
  await proc.exited;
  const durationMs = performance.now() - start;
  clearTimeout(timer);
  // A child of the command may still hold the pipes open: do not wait for it.
  const [out, err] = await Promise.all([within(stdout, GRACE_MS, ""), within(stderr, GRACE_MS, "")]);
  return {
    exitCode: timedOut ? null : proc.exitCode,
    signal: proc.signalCode === null ? null : String(proc.signalCode),
    stdout: out,
    stderr: err,
    timedOut,
    durationMs,
  };
}

/** Whether this Bun can run a command under a pseudo-terminal (`Bun.spawn` with `terminal`). */
export function ptyAvailable(): { ok: true } | { ok: false; reason: string } {
  if (process.platform === "win32") return { ok: false, reason: "no pseudo-terminal support on Windows in this verifier" };
  const bun: { version: string } = Bun;
  if (!("Terminal" in bun)) return { ok: false, reason: `Bun ${bun.version} has no Bun.Terminal; it needs a Bun whose Bun.spawn takes a terminal option` };
  return { ok: true };
}

/**
 * Runs a command under a pseudo-terminal: stdin, stdout and stderr are the
 * terminal, so the command sees a TTY. Nothing is typed into it. The output
 * is what the terminal received from stdout and stderr together.
 */
export async function runPty(cmd: string[], opts: SpawnOptions): Promise<PtyResult> {
  const avail = ptyAvailable();
  if (!avail.ok) return { available: false, reason: avail.reason };
  const start = performance.now();
  const decoder = new TextDecoder();
  let output = "";
  let closed!: () => void;
  const eof = new Promise<void>(r => (closed = r));
  let proc: Bun.Subprocess;
  try {
    proc = Bun.spawn(cmd, {
      cwd: opts.cwd,
      env: opts.env,
      terminal: {
        cols: 120,
        rows: 40,
        data(_t, data) {
          output += decoder.decode(data, { stream: true });
        },
        exit() {
          closed();
        },
      },
    });
  } catch (e) {
    return { available: false, reason: `Bun.spawn with a terminal failed: ${(e as Error).message}` };
  }
  if (!proc.terminal) {
    proc.kill("SIGKILL");
    return { available: false, reason: `Bun ${Bun.version} gave no terminal to the process` };
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    proc.kill("SIGKILL");
  }, opts.timeoutMs);
  await proc.exited;
  const durationMs = performance.now() - start;
  clearTimeout(timer);
  await within(eof, GRACE_MS, undefined);
  proc.terminal.close();
  output += decoder.decode();
  return { available: true, output, exitCode: timedOut ? null : proc.exitCode, timedOut, durationMs };
}

/**
 * An escape sequence: CSI (colour, cursor movement), OSC (titles, links), or
 * a two-character escape. No `g` flag: a global regex keeps `lastIndex`
 * between calls to `test` and `exec`, and then misses.
 */
const ESCAPE = /\x1b(?:\[[0-?]*[ -\/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[@-Z\\-_])/;

/** The first escape sequence in `s`, or null. */
export function findEscape(s: string): string | null {
  return ESCAPE.exec(s)?.[0] ?? null;
}

export function hasEscape(s: string): boolean {
  return ESCAPE.test(s);
}

/** Splits a command written in the config into words. Double and single quotes group words. */
export function words(cmd: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|([^\s"']+)/g;
  let end = -1;
  for (const m of cmd.matchAll(re)) {
    const piece = m[1] ?? m[2] ?? m[3] ?? "";
    const idx = m.index ?? 0;
    // Pieces with no space between them form one word: a"b c"d.
    if (idx === end) out[out.length - 1] += piece;
    else out.push(piece);
    end = idx + m[0].length;
  }
  return out;
}
