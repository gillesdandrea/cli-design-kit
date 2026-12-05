import { at, outcome, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * A4: no command prompts. Runs the bare root and each configured read command
 * with stdin closed; a command still running at the timeout fails.
 */
const rule: Rule = {
  id: "A4",
  level: "MUST",
  async check(ctx) {
    const targets = [[], ...(await ctx.probeTargets([ctx.config.notFoundCommand]))];
    const fails: Fails = [];
    for (const t of targets) {
      const r = await ctx.run(t);
      if (r.timedOut) fails.push(at(t, `${ctx.show(t)}: no exit after ${ctx.config.timeoutMs} ms with stdin closed; killed (a prompt or a wait)`));
    }
    return outcome(fails, [], `the root and ${targets.length - 1} configured commands exit with stdin closed, within ${ctx.config.timeoutMs} ms`);
  },
};

export default rule;
