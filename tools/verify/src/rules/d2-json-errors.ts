import { at, NO_SUCH_FLAG, ended, isObject, lines, outcome, parseJson, snip, type Fails } from "../check";
import type { Ctx } from "../context";
import type { Rule } from "../types";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function jsonError(ctx: Ctx, args: string[]): Promise<string | null> {
  const cmd = ctx.show(args);
  const r = await ctx.run(args);
  if (r.exitCode === 0 || r.timedOut || r.error) return `${cmd}: ${ended(r, ctx.config.timeoutMs)}, no error to read`;
  if (r.stdout.trim() !== "") return `${cmd}: stdout is not empty, ${snip(r.stdout)}`;
  const ls = lines(r.stderr);
  if (ls.length !== 1) return `${cmd}: stderr has ${ls.length} lines, expected one JSON line; starts ${snip(r.stderr)}`;
  const p = parseJson(ls[0]!);
  if (!p.ok || !isObject(p.value)) return `${cmd}: stderr is not a JSON object, ${snip(ls[0]!)}`;
  const o = p.value;
  if (Object.keys(o)[0] !== "schema" || o.schema !== `${ctx.brick}.error/1`) return `${cmd}: expected "schema": "${ctx.brick}.error/1" first, got ${snip(ls[0]!)}`;
  const e = o.error;
  if (!isObject(e)) return `${cmd}: no "error" object`;
  if (typeof e.code !== "string" || !SLUG.test(e.code)) return `${cmd}: "error.code" is not a slug`;
  if (typeof e.message !== "string") return `${cmd}: no "error.message" string`;
  if (!("hint" in e) || (e.hint !== null && typeof e.hint !== "string")) return `${cmd}: "error.hint" missing (a string, or null)`;
  return null;
}

/**
 * D2: under `--json` an error is one line on stderr,
 * `{"schema":"<brick>.error/1","error":{"code","message","hint"}}`, and stdout
 * is empty. Probes a bad flag on the root and on the first read command, and
 * the not-found command.
 */
const rule: Rule = {
  id: "D2",
  level: "MUST",
  async check(ctx) {
    const probes = [["--json", NO_SUCH_FLAG]];
    const first = ctx.config.reads[0];
    if (first) probes.push([...first, "--json", NO_SUCH_FLAG]);
    const gaps: string[] = [];
    const nf = ctx.config.notFoundCommand;
    if (nf) probes.push([...nf, "--json"]);
    else gaps.push("the not-found error: set notFoundCommand");
    const fails: Fails = [];
    for (const args of probes) {
      const bad = await jsonError(ctx, args);
      if (bad) fails.push(at(args, bad));
    }
    return outcome(fails, gaps, `${probes.length} errors under --json are one ${ctx.brick}.error/1 line on stderr, stdout empty`);
  },
};

export default rule;
