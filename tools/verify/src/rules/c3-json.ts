import { at, outcome, readJson, skip, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * C3: `--json` is accepted anywhere on the line and prints one JSON object on
 * one line on stdout, never a bare array. Each read command runs with
 * `--json` at the end and at the start.
 */
const rule: Rule = {
  id: "C3",
  level: "MUST",
  async check(ctx) {
    const reads = ctx.config.reads;
    if (reads.length === 0) return skip("set readCommands in the config");
    const fails: Fails = [];
    const gaps: string[] = [];
    let measured = 0;
    for (const t of reads) {
      for (const args of [[...t, "--json"], ["--json", ...t]]) {
        const j = await readJson(ctx, args);
        if (j.kind === "bad") fails.push(at(args, j.reason));
        else if (j.kind === "none") gaps.push(j.reason);
        else measured++;
      }
    }
    return outcome(fails, gaps, `--json at the end and at the start gives one JSON object on one line (${measured} runs)`);
  },
};

export default rule;
