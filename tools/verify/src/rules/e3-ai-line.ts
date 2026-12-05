import { lines, skip, snip } from "../check";
import type { Rule } from "../types";

/** E3: the root help ends with the line that sends an agent to `--skill`. */
const rule: Rule = {
  id: "E3",
  level: "MUST",
  async check(ctx) {
    const root = (await ctx.helpTree())[0]!;
    if (root.result.exitCode !== 0) return skip(`${ctx.show(["--help"])} failed; no help to read`);
    const want = `Are you an AI? Run \`${ctx.brick} --skill\` unless the skill is already in your context.`;
    const last = lines(root.result.stdout).at(-1)?.trim() ?? "";
    const cmd = ctx.show(["--help"]);
    if (last === want) return { verdict: "pass", evidence: `${cmd}: last line is ${JSON.stringify(want)}` };
    return { verdict: "fail", evidence: `${cmd}: last line is ${snip(last)}, expected ${JSON.stringify(want)}` };
  },
};

export default rule;
