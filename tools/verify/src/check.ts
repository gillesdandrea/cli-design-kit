/** Small helpers shared by the rules. */
import type { Ctx } from "./context";
import type { Failure, Outcome, RunResult } from "./types";

/** A failure on the command that `args` runs: a declared exception for that command can cover it. */
/** The failures a rule collects: plain text, or `at(args, text)` for one command. */
export type Fails = (string | Failure)[];

export function at(args: string[], text: string): Failure {
  return { args, text };
}

/**
 * The verdict of a rule that probes several things. Any failure fails the
 * rule, and its evidence is the first failure. A failure made with `at(args,
 * text)` names the command it is about, so a declared exception can cover it;
 * a plain string is a failure no exception covers. With no failure, anything
 * not measured makes it a skip that says what is missing. Otherwise it passes.
 */
export function outcome(fails: (string | Failure)[], gaps: string[], passed: string): Outcome {
  if (fails.length > 0) {
    const failures = fails.map(f => (typeof f === "string" ? { args: null, text: f } : f));
    const more = fails.length > 1 ? ` (and ${fails.length - 1} more)` : "";
    return { verdict: "fail", evidence: failures[0]!.text + more, failures };
  }
  if (gaps.length > 0) {
    return { verdict: "skip", evidence: `${passed ? `${passed}; ` : ""}not measured: ${gaps.join("; ")}` };
  }
  return { verdict: "pass", evidence: passed };
}

export function skip(reason: string): Outcome {
  return { verdict: "skip", evidence: reason };
}

/** The first non-empty line of `s`, quoted and cut to `max` characters. */
export function snip(s: string, max = 80): string {
  const line = s.split("\n").map(l => l.trimEnd()).find(l => l.trim() !== "") ?? "";
  return JSON.stringify(line.length > max ? `${line.slice(0, max)}…` : line);
}

/** How a probe ended: "exit 2", "no exit after 5000 ms", "killed by SIGSEGV", "could not start: …". */
export function ended(r: RunResult, timeoutMs?: number): string {
  if (r.error) return `could not start: ${r.error}`;
  if (r.timedOut) return `no exit after ${timeoutMs ?? "the timeout"} ms`;
  if (r.exitCode === null) return `killed by ${r.signal ?? "a signal"}`;
  return `exit ${r.exitCode}`;
}

/** The non-empty lines of `s`, right-trimmed. */
export function lines(s: string): string[] {
  return s.split("\n").map(l => l.trimEnd()).filter(l => l.trim() !== "");
}

export function parseJson(s: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(s) };
  } catch {
    return { ok: false };
  }
}

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type JsonRead =
  | { kind: "object"; value: Record<string, unknown>; result: RunResult }
  | { kind: "bad"; reason: string; result: RunResult }
  | { kind: "none"; reason: string; result: RunResult };

/**
 * Runs `args` and reads stdout as the result of a `--json` command.
 * `object`: one line holding one JSON object. `bad`: stdout has something
 * else, or `--json` was refused as a usage error (exit 2). `none`: no result
 * on stdout to judge (an error, a timeout).
 */
export async function readJson(ctx: Ctx, args: string[]): Promise<JsonRead> {
  const result = await ctx.run(args);
  const cmd = ctx.show(args);
  if (result.timedOut || result.error) return { kind: "none", reason: `${cmd}: ${ended(result, ctx.config.timeoutMs)}`, result };
  const out = lines(result.stdout);
  if (out.length === 0) {
    if (result.exitCode === 2) return { kind: "bad", reason: `${cmd}: exit 2, --json refused: ${snip(result.stderr)}`, result };
    return { kind: "none", reason: `${cmd}: ${ended(result)} with nothing on stdout, stderr ${snip(result.stderr)}`, result };
  }
  if (out.length > 1) return { kind: "bad", reason: `${cmd}: stdout has ${out.length} lines, expected one JSON object on one line`, result };
  const parsed = parseJson(out[0]!);
  if (!parsed.ok) return { kind: "bad", reason: `${cmd}: stdout is not JSON: ${snip(out[0]!)}`, result };
  if (Array.isArray(parsed.value)) return { kind: "bad", reason: `${cmd}: stdout is a bare JSON array`, result };
  if (!isObject(parsed.value)) return { kind: "bad", reason: `${cmd}: stdout is JSON but not an object: ${snip(out[0]!)}`, result };
  return { kind: "object", value: parsed.value, result };
}

/** The unknown flag every probe uses. */
export const NO_SUCH_FLAG = "--no-such-flag";
