import { ended, escapeRe, lines, outcome, snip, type Fails } from "../check";
import type { Rule } from "../types";

/** A2: `--version` and `-V` print `<name> <semver> (<commit> <build date>)`; `-v` never means version. */
const rule: Rule = {
  id: "A2",
  level: "MUST",
  async check(ctx) {
    const shape = new RegExp(
      `^${escapeRe(ctx.brick)} \\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)? \\([0-9a-f]{7,40} \\d{4}-\\d{2}-\\d{2}\\)$`,
    );
    const fails: Fails = [];
    let shown = "";
    for (const flag of ["--version", "-V"]) {
      const r = await ctx.run([flag], { where: "empty" });
      const out = lines(r.stdout);
      if (r.exitCode !== 0) fails.push(`${ctx.show([flag])}: ${ended(r, ctx.config.timeoutMs)}`);
      else if (out.length !== 1) fails.push(`${ctx.show([flag])}: ${out.length} lines on stdout, expected one`);
      else if (!shape.test(out[0]!)) fails.push(`${ctx.show([flag])}: ${snip(out[0]!)} is not "${ctx.brick} <semver> (<commit> <YYYY-MM-DD>)"`);
      else shown = out[0]!;
    }
    const v = await ctx.run(["-v"], { where: "empty" });
    if (v.exitCode === 0 && /\d+\.\d+\.\d+/.test(lines(v.stdout)[0] ?? "")) {
      fails.push(`${ctx.show(["-v"])}: printed a version, ${snip(v.stdout)}; -v must not mean version`);
    }
    return outcome(fails, [], `--version and -V print ${JSON.stringify(shown)}; -v is not version`);
  },
};

export default rule;
