import { at, ended, outcome, skip, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * F5: `status` is a cheap probe that exits 0 or 3. Runs the `status` read
 * command here and in an empty directory. Needs `status` in `readCommands`.
 */
const rule: Rule = {
  id: "F5",
  level: "MUST",
  async check(ctx) {
    const status = ctx.config.reads.find(t => t[0] === "status");
    if (!status) return skip("add status to readCommands");
    const fails: Fails = [];
    const seen: string[] = [];
    for (const where of ["here", "empty"] as const) {
      const r = await ctx.run(status, { where });
      const place = where === "here" ? ctx.here : "an empty directory";
      if (r.exitCode !== 0 && r.exitCode !== 3) fails.push(at(status, `${ctx.show(status)} in ${place}: ${ended(r, ctx.config.timeoutMs)}, expected 0 or 3`));
      else seen.push(`exit ${r.exitCode} in ${place}`);
    }
    return outcome(fails, [], `${ctx.show(status)}: ${seen.join(", ")}`);
  },
};

export default rule;
