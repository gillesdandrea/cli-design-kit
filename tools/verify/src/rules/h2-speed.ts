import { ended } from "../check";
import type { Rule } from "../types";

const RUNS = 3;
const LIMIT_MS = 100;

/** H2: `--help` and `--version` answer in under 100 ms. The median of three runs, process start included. */
const rule: Rule = {
  id: "H2",
  level: "SHOULD",
  async check(ctx) {
    const parts: string[] = [];
    let slow = false;
    for (const flag of ["--help", "--version"]) {
      const times: number[] = [];
      for (let i = 0; i < RUNS; i++) {
        const r = await ctx.run([flag], { where: "empty", fresh: true });
        if (r.exitCode !== 0) return { verdict: "fail", evidence: `${ctx.show([flag])}: ${ended(r, ctx.config.timeoutMs)}` };
        times.push(r.durationMs);
      }
      const median = times.sort((a, b) => a - b)[Math.floor(RUNS / 2)]!;
      if (median >= LIMIT_MS) slow = true;
      parts.push(`${flag} ${Math.round(median)} ms`);
    }
    const evidence = `median of ${RUNS} runs, process start included: ${parts.join(", ")} (limit ${LIMIT_MS} ms)`;
    return { verdict: slow ? "fail" : "pass", evidence };
  },
};

export default rule;
