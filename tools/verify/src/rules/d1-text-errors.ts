import { at, NO_SUCH_FLAG, ended, lines, outcome, snip, type Fails } from "../check";
import type { Ctx } from "../context";
import type { Rule } from "../types";

/** The problem with a text error on stderr, or null when it is `<brick>: <cause>` then at most a `hint:` line. */
function textError(ctx: Ctx, args: string[], stderr: string): string | null {
  const cmd = ctx.show(args);
  const ls = lines(stderr);
  if (ls.length === 0) return `${cmd}: nothing on stderr`;
  if (!ls[0]!.startsWith(`${ctx.brick}: `)) return `${cmd}: stderr starts ${snip(ls[0]!)}, expected "${ctx.brick}: <cause>"`;
  if (ls.length > 2) return `${cmd}: stderr has ${ls.length} lines, expected "${ctx.brick}: <cause>" and at most a "hint:" line`;
  if (ls.length === 2 && !ls[1]!.startsWith("hint: ")) return `${cmd}: second stderr line is ${snip(ls[1]!)}, expected "hint: …"`;
  return null;
}

/** D1: a text error is `<brick>: <cause>` on stderr, then `hint: …` when there is one. Usage errors too. */
const rule: Rule = {
  id: "D1",
  level: "MUST",
  async check(ctx) {
    const fails: Fails = [];
    const gaps: string[] = [];
    const usage = [NO_SUCH_FLAG];
    const u = await ctx.run(usage);
    if (u.exitCode === 0 || u.timedOut) fails.push(`${ctx.show(usage)}: ${ended(u, ctx.config.timeoutMs)}, no error to read`);
    else {
      const bad = textError(ctx, usage, u.stderr);
      if (bad) fails.push(bad);
    }
    const nf = ctx.config.notFoundCommand;
    if (!nf) gaps.push("the not-found error: set notFoundCommand");
    else {
      const r = await ctx.run(nf);
      if (r.exitCode === 0 || r.timedOut) fails.push(at(nf, `${ctx.show(nf)}: ${ended(r, ctx.config.timeoutMs)}, no error to read`));
      else {
        const bad = textError(ctx, nf, r.stderr);
        if (bad) fails.push(at(nf, bad));
      }
    }
    return outcome(fails, gaps, `errors read "${ctx.brick}: <cause>" then "hint: …": ${snip(u.stderr)}`);
  },
};

export default rule;
