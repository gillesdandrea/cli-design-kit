import { ended, escapeRe, outcome, snip, type Fails } from "../check";
import type { Rule } from "../types";

/** The `key: value` pairs of a SKILL.md frontmatter, or null when there is none. */
export function frontmatter(text: string): Record<string, string> | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!m) return null;
  const out: Record<string, string> = {};
  const ls = m[1]!.split(/\r?\n/);
  for (let i = 0; i < ls.length; i++) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(ls[i]!);
    if (!kv) continue;
    let value = kv[2]!.trim();
    // A folded or literal block (`>`, `|`), or a value on the next indented lines.
    if (value === "" || /^[>|][+-]?$/.test(value)) {
      const more: string[] = [];
      while (i + 1 < ls.length && /^\s+\S/.test(ls[i + 1]!)) more.push(ls[++i]!.trim());
      value = more.join(" ");
    }
    out[kv[1]!] = value.replace(/^(["'])(.*)\1$/, "$2");
  }
  return out;
}

/**
 * G1: `--skill` prints a SKILL.md whose frontmatter has `name` equal to the
 * brick and a `description`, exit 0, in an empty directory. When that skill
 * names other guides (`<brick> --skill <topic> [<file>]`), each prints with
 * exit 0, a topic's `name` is `<brick>-<topic>`, `--skill list` works, and an
 * unknown topic exits 3.
 */
const rule: Rule = {
  id: "G1",
  level: "MUST",
  async check(ctx) {
    const fails: Fails = [];
    const main = ["--skill"];
    const r = await ctx.run(main, { where: "empty" });
    if (r.exitCode !== 0) return { verdict: "fail", evidence: `${ctx.show(main)} (in an empty directory): ${ended(r, ctx.config.timeoutMs)}, stderr ${snip(r.stderr)}` };
    const fm = frontmatter(r.stdout);
    if (!fm) return { verdict: "fail", evidence: `${ctx.show(main)}: no frontmatter; stdout starts ${snip(r.stdout)}` };
    if (fm.name !== ctx.brick) fails.push(`${ctx.show(main)}: frontmatter name is ${JSON.stringify(fm.name ?? null)}, expected ${JSON.stringify(ctx.brick)}`);
    if (!fm.description) fails.push(`${ctx.show(main)}: frontmatter has no description`);

    const re = new RegExp(`\`${escapeRe(ctx.brick)} --skill ([a-z0-9][a-z0-9-]*)(?: ([a-z0-9][\\w.-]*))?\``, "g");
    const guides = new Map<string, string[]>();
    for (const m of r.stdout.matchAll(re)) {
      if (m[1] === "list") continue;
      const args = ["--skill", m[1]!, ...(m[2] ? [m[2]] : [])];
      guides.set(args.join(" "), args);
    }
    for (const args of guides.values()) {
      const g = await ctx.run(args, { where: "empty" });
      if (g.exitCode !== 0) {
        fails.push(`${ctx.show(args)}: ${ended(g, ctx.config.timeoutMs)}`);
        continue;
      }
      if (args.length === 2) {
        const want = `${ctx.brick}-${args[1]}`;
        const name = frontmatter(g.stdout)?.name;
        if (name !== want) fails.push(`${ctx.show(args)}: frontmatter name is ${JSON.stringify(name ?? null)}, expected ${JSON.stringify(want)}`);
      } else if (g.stdout.trim() === "") fails.push(`${ctx.show(args)}: exit 0 with nothing on stdout`);
    }
    let extra = "no other guide named in the skill";
    if (guides.size > 0) {
      const list = ["--skill", "list"];
      const l = await ctx.run(list, { where: "empty" });
      if (l.exitCode !== 0 || l.stdout.trim() === "") fails.push(`${ctx.show(list)}: ${ended(l, ctx.config.timeoutMs)}, stdout ${snip(l.stdout)}`);
      const unknown = ["--skill", "no-such-topic"];
      const u = await ctx.run(unknown, { where: "empty" });
      if (u.exitCode !== 3) fails.push(`${ctx.show(unknown)}: ${ended(u, ctx.config.timeoutMs)}, expected 3 (not-found)`);
      extra = `${guides.size} other guides print, --skill list works, an unknown topic exits 3`;
    }
    return outcome(fails, [], `${ctx.show(main)} in an empty directory: SKILL.md named ${JSON.stringify(fm.name)} with a description; ${extra}`);
  },
};

export default rule;
