import { at, NO_SUCH_FLAG, isObject, lines, outcome, parseJson, skip, type Fails } from "../check";
import type { Rule } from "../types";

/** The slug carried by a JSON run: `outcome` in a result on stdout, or `error.code` on stderr. */
function slugOf(stdout: string, stderr: string): string | null {
  const out = lines(stdout).at(-1);
  if (out) {
    const p = parseJson(out);
    if (p.ok && isObject(p.value) && typeof p.value.outcome === "string") return p.value.outcome;
  }
  const err = lines(stderr).at(-1);
  if (err) {
    const p = parseJson(err);
    if (p.ok && isObject(p.value) && isObject(p.value.error) && typeof p.value.error.code === "string") return p.value.error.code;
  }
  return null;
}

/**
 * D4: every non-zero exit comes with a slug, `error.code` or `outcome`.
 * Looks at every `--json` probe that exits non-zero: the bad flag, the read
 * commands, the not-found command.
 */
const rule: Rule = {
  id: "D4",
  level: "MUST",
  async check(ctx) {
    const probes = [["--json", NO_SUCH_FLAG], ...ctx.config.reads.map(t => [...t, "--json"])];
    if (ctx.config.notFoundCommand) probes.push([...ctx.config.notFoundCommand, "--json"]);
    const fails: Fails = [];
    const seen: string[] = [];
    for (const args of probes) {
      const r = await ctx.run(args);
      if (r.exitCode === null || r.exitCode === 0) continue;
      const slug = slugOf(r.stdout, r.stderr);
      if (slug === null) fails.push(at(args, `${ctx.show(args)}: exit ${r.exitCode} with no "error.code" on stderr nor "outcome" on stdout`));
      else seen.push(`${r.exitCode} ${slug}`);
    }
    if (fails.length === 0 && seen.length === 0) return skip("no --json probe exited non-zero");
    return outcome(fails, [], `each non-zero exit carries a slug: ${seen.join(", ")}`);
  },
};

export default rule;
