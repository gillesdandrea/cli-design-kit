import { listsShortFlag } from "../help";
import type { Rule } from "../types";

/** A5: a brick whose behaviour depends on the current directory takes `-C <dir>`. Needs `cwdDependent`. */
const rule: Rule = {
  id: "A5",
  level: "MUST",
  async check(ctx) {
    if (ctx.config.cwdDependent === undefined) return { verdict: "skip", evidence: "set cwdDependent in the config to say whether the brick depends on the current directory" };
    if (!ctx.config.cwdDependent) return { verdict: "skip", evidence: "cwdDependent is false: the rule does not apply" };
    const root = (await ctx.helpTree())[0]!;
    if (listsShortFlag(root.result.stdout, "-C")) return { verdict: "pass", evidence: `${ctx.show(["--help"])} lists -C` };
    return { verdict: "fail", evidence: `${ctx.show(["--help"])} does not list -C, and cwdDependent is true` };
  },
};

export default rule;
