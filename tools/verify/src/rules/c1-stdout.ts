import { at, NO_SUCH_FLAG, escapeRe, lines, outcome, parseJson, skip, snip, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * C1: stdout holds the result and nothing else. For each read command,
 * stdout has no diagnostic line (`<brick>:`, `warning:`, `error:`, `hint:`,
 * `note:`), and under `--json` every stdout line is JSON. An error (the
 * unknown-flag probe, the not-found command) leaves stdout empty.
 */
const rule: Rule = {
  id: "C1",
  level: "MUST",
  async check(ctx) {
    const reads = ctx.config.reads;
    if (reads.length === 0 && !ctx.config.notFoundCommand) return skip("set readCommands in the config");
    const diag = new RegExp(`^(?:${escapeRe(ctx.brick)}(?: [\\w-]+)*:|warning:|warn:|error:|hint:|note:)`, "i");
    const fails: Fails = [];
    for (const t of reads) {
      const plain = await ctx.run(t);
      const d = lines(plain.stdout).find(l => diag.test(l));
      if (d) fails.push(at(t, `${ctx.show(t)}: stdout has a diagnostic line ${snip(d)}`));
      const args = [...t, "--json"];
      const j = await ctx.run(args);
      const notJson = lines(j.stdout).find(l => !parseJson(l).ok);
      if (notJson !== undefined) fails.push(at(args, `${ctx.show(args)}: stdout has a line that is not JSON, ${snip(notJson)}`));
    }
    const errors = [[NO_SUCH_FLAG], ...(ctx.config.notFoundCommand ? [ctx.config.notFoundCommand] : [])];
    for (const t of errors) {
      const r = await ctx.run(t);
      if (r.exitCode !== 0 && !r.timedOut && r.stdout.trim() !== "") fails.push(at(t, `${ctx.show(t)}: an error, but stdout has ${snip(r.stdout)}`));
    }
    return outcome(fails, [], `no diagnostics on stdout for ${reads.length} read commands, plain and with --json; errors leave stdout empty`);
  },
};

export default rule;
