#!/usr/bin/env bun
import { ConfigError, loadConfig } from "./config";
import { Ctx } from "./context";
import { rules } from "./rules";
import { words } from "./run";
import type { Config, Exception, Failure, Outcome, Rule, RuleResult } from "./types";

export type VerifyOptions = {
  /** Run only these rule ids. */
  only?: string[];
  /** The environment the probes start from (default: this process's). */
  env?: Record<string, string | undefined>;
};

export type DeclaredException = Exception & { applied: boolean };

export type Report = {
  results: RuleResult[];
  /** Every exception the config declares, in its order, and whether it covered a failure. */
  exceptions: DeclaredException[];
};

/**
 * Applies the config's exceptions for this rule. A failure is covered when it
 * names a command (`at(args, …)` in the rule) and an exception for this rule
 * id names the same command. When every failure is covered the verdict is
 * `excepted`; when some are not, the rule still fails on those.
 */
async function applyExceptions(ctx: Ctx, rule: Rule, out: Outcome, applied: Set<Exception>): Promise<Outcome> {
  const mine = ctx.config.exceptions.filter(e => e.rule === rule.id);
  if (out.verdict !== "fail" || !out.failures || mine.length === 0) return out;
  const targets = await Promise.all(mine.map(async e => ({ e, command: await ctx.commandOf(words(e.command)) })));
  const used = new Set<Exception>();
  const uncovered: Failure[] = [];
  for (const f of out.failures) {
    const command = f.args ? await ctx.commandOf(f.args) : "";
    const hit = command === "" ? undefined : targets.find(t => t.command === command)?.e;
    if (hit) used.add(hit);
    else uncovered.push(f);
  }
  if (used.size === 0) return out;
  for (const e of used) applied.add(e);
  const note = [...used].map(e => `exception for ${JSON.stringify(e.command)} applied: ${e.reason}`).join("; ");
  if (uncovered.length === 0) {
    const n = out.failures.length;
    return { verdict: "excepted", evidence: `${out.failures[0]!.text}${n > 1 ? ` (and ${n - 1} more)` : ""}; ${note}` };
  }
  const more = uncovered.length > 1 ? ` (and ${uncovered.length - 1} more)` : "";
  return { verdict: "fail", evidence: `${uncovered[0]!.text}${more}; ${note}` };
}

/** Runs the rules on the brick the config describes. F1 runs first, so that no other probe hides a change of state. */
export async function verify(config: Config, opts: VerifyOptions = {}): Promise<Report> {
  const ctx = new Ctx(config, opts.env);
  const chosen = rules.filter(r => !opts.only || opts.only.includes(r.id));
  const order = [...chosen.filter(r => r.id === "F1"), ...chosen.filter(r => r.id !== "F1")];
  const byId = new Map<string, RuleResult>();
  const applied = new Set<Exception>();
  try {
    for (const rule of order) {
      let out: Outcome;
      try {
        out = await applyExceptions(ctx, rule, await rule.check(ctx), applied);
      } catch (e) {
        out = { verdict: "fail", evidence: `verifier error: ${(e as Error).message}` };
      }
      byId.set(rule.id, { id: rule.id, level: rule.level, verdict: out.verdict, evidence: out.evidence });
    }
  } finally {
    ctx.dispose();
  }
  return {
    results: chosen.map(r => byId.get(r.id)!),
    exceptions: config.exceptions.map(e => ({ ...e, applied: applied.has(e) })),
  };
}

export function summary(results: RuleResult[]) {
  const count = (v: string, level?: string) => results.filter(r => r.verdict === v && (!level || r.level === level)).length;
  return {
    pass: count("pass"),
    excepted: count("excepted"),
    fail: count("fail"),
    skip: count("skip"),
    mustFail: count("fail", "MUST"),
    shouldFail: count("fail", "SHOULD"),
  };
}

export function report({ results, exceptions }: Report): string {
  const s = summary(results);
  const body = results.map(r => `${r.id.padEnd(3)} ${r.level.padEnd(6)} ${r.verdict.padEnd(8)}  ${r.evidence.replace(/\s*\n\s*/g, " ")}`);
  const tail = `${results.length} rules: ${s.pass} pass, ${s.excepted} excepted, ${s.fail} fail (${s.mustFail} MUST, ${s.shouldFail} SHOULD), ${s.skip} skip`;
  const declared =
    exceptions.length === 0
      ? "Declared exceptions: none"
      : [
          "Declared exceptions:",
          ...exceptions.map(
            e => `${e.rule.padEnd(3)} ${JSON.stringify(e.command)}  ${e.applied ? "applied" : "not applied"}  reason: ${e.reason}; granted by ${e.grantedBy} on ${e.grantedOn}`,
          ),
        ].join("\n");
  return `${body.join("\n")}\n\n${tail}\n\n${declared}\n`;
}

const USAGE = `usage: bun tools/verify/src/verify.ts <config.json> [--json]

Probes the brick the config describes and reports each rule of the brick CLI
convention as pass, fail, skip or excepted (it failed only on commands covered
by an exception the config declares). The report ends with every declared
exception.

Exit codes: 0 no MUST rule fails (excepted counts as a pass); 1 a MUST rule
fails; 2 usage or config error.
`;

export async function main(argv: string[]): Promise<number> {
  let json = false;
  const positional: string[] = [];
  for (const a of argv) {
    if (a === "-h" || a === "--help") {
      process.stdout.write(USAGE);
      return 0;
    }
    if (a === "--json") json = true;
    else if (a.startsWith("-")) {
      process.stderr.write(`verify: unknown flag ${a}\n${USAGE}`);
      return 2;
    } else positional.push(a);
  }
  if (positional.length !== 1) {
    process.stderr.write(`verify: expected one config path\n${USAGE}`);
    return 2;
  }
  let config: Config;
  try {
    config = await loadConfig(positional[0]!);
  } catch (e) {
    if (e instanceof ConfigError) {
      process.stderr.write(`verify: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
  const rep = await verify(config);
  const s = summary(rep.results);
  if (json) {
    const body = { schema: "verify.report/1", brick: config.brick, results: rep.results, summary: s, exceptions: rep.exceptions };
    process.stdout.write(`${JSON.stringify(body)}\n`);
  } else process.stdout.write(report(rep));
  return s.mustFail > 0 ? 1 : 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
