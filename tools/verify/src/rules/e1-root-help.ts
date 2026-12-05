import { skip } from "../check";
import type { Rule } from "../types";

const MAX_LINES = 60;

/**
 * E1: the root help fits in about 60 lines, with one line per command. Fails
 * above 60 lines or when a command is listed twice. Whether the groups follow
 * who runs each command needs a reader; the evidence names the sections.
 */
const rule: Rule = {
  id: "E1",
  level: "MUST",
  async check(ctx) {
    const root = (await ctx.helpTree())[0]!;
    if (root.result.exitCode !== 0) return skip(`${ctx.show(["--help"])} failed; no help to read`);
    const text = root.result.stdout.replace(/\n+$/, "");
    const count = text.split("\n").length;
    const names = root.commands.map(c => c.name);
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    const cmd = ctx.show(["--help"]);
    if (count > MAX_LINES) return { verdict: "fail", evidence: `${cmd}: ${count} lines, more than ${MAX_LINES}` };
    if (twice) return { verdict: "fail", evidence: `${cmd}: command ${JSON.stringify(twice)} is listed twice` };
    const sections = text.split("\n").filter(l => /^\S.*:\s*$/.test(l)).map(l => l.trim().replace(/:$/, ""));
    return { verdict: "pass", evidence: `${cmd}: ${count} lines, ${names.length} commands; sections: ${sections.join(", ") || "none"}` };
  },
};

export default rule;
