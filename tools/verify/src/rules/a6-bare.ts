import { ended, snip } from "../check";
import type { Rule } from "../types";

/** A6: the bare program prints the root help on stderr and exits 2. */
const rule: Rule = {
  id: "A6",
  level: "SHOULD",
  async check(ctx) {
    const r = await ctx.run([]);
    const cmd = ctx.show([]);
    if (r.exitCode !== 2) return { verdict: "fail", evidence: `${cmd}: ${ended(r, ctx.config.timeoutMs)}, expected exit 2` };
    if (r.stdout.trim() !== "") return { verdict: "fail", evidence: `${cmd}: exit 2 but stdout has ${snip(r.stdout)}; help belongs on stderr` };
    if (r.stderr.trim() === "") return { verdict: "fail", evidence: `${cmd}: exit 2 with nothing on stderr` };
    return { verdict: "pass", evidence: `${cmd}: exit 2, help on stderr starting ${snip(r.stderr)}` };
  },
};

export default rule;
