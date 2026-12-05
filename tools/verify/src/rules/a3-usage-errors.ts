import { at, NO_SUCH_FLAG, ended, outcome, snip, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * A3: an unknown flag exits 2 with a message. Probed on the root and on the
 * configured read commands only; on every command when `probeAllCommands` is set.
 */
const rule: Rule = {
  id: "A3",
  level: "MUST",
  async check(ctx) {
    const targets = [[], ...(await ctx.probeTargets([ctx.config.notFoundCommand]))];
    const fails: Fails = [];
    for (const t of targets) {
      const args = [...t, NO_SUCH_FLAG];
      const r = await ctx.run(args);
      if (r.exitCode !== 2) fails.push(at(args, `${ctx.show(args)}: ${ended(r, ctx.config.timeoutMs)}, expected exit 2`));
      else if (r.stderr.trim() === "") fails.push(at(args, `${ctx.show(args)}: exit 2 with nothing on stderr`));
    }
    const first = await ctx.run([NO_SUCH_FLAG]);
    return outcome(fails, [], `${NO_SUCH_FLAG} exits 2 on the root and ${targets.length - 1} configured commands; root says ${snip(first.stderr)}`);
  },
};

export default rule;
