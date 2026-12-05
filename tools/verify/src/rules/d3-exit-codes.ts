import { at, NO_SUCH_FLAG, ended, outcome, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * D3: exit codes. Usage errors exit 2 (the unknown-flag probe on the root and
 * the read commands); the not-found command exits 3, as text and with `--json`.
 */
const rule: Rule = {
  id: "D3",
  level: "MUST",
  async check(ctx) {
    const fails: Fails = [];
    const gaps: string[] = [];
    const usage = [[], ...(await ctx.probeTargets())].map(t => [...t, NO_SUCH_FLAG]);
    for (const args of usage) {
      const r = await ctx.run(args);
      if (r.exitCode !== 2) fails.push(at(args, `usage: ${ctx.show(args)}: ${ended(r, ctx.config.timeoutMs)}, expected 2`));
    }
    const nf = ctx.config.notFoundCommand;
    if (!nf) gaps.push("not-found = 3: set notFoundCommand");
    else {
      for (const args of [nf, [...nf, "--json"]]) {
        const r = await ctx.run(args);
        if (r.exitCode !== 3) fails.push(at(args, `not-found: ${ctx.show(args)}: ${ended(r, ctx.config.timeoutMs)}, expected 3`));
      }
    }
    return outcome(fails, gaps, `usage errors exit 2 (${usage.length} probes)${nf ? `; ${ctx.show(nf)} exits 3` : ""}`);
  },
};

export default rule;
