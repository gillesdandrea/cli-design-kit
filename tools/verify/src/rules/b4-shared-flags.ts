import { at, outcome, skip, type Fails } from "../check";
import type { Rule } from "../types";

/** Short flags that belong to one long flag. */
const PAIRS: [string, string][] = [
  ["-h", "--help"],
  ["-V", "--version"],
  ["-q", "--quiet"],
  ["-v", "--verbose"],
];
const TAKES_VALUE = new Set(["--timeout", "--limit", "--color"]);
const NO_VALUE = new Set(["--help", "--version", "--json", "--quiet", "--verbose", "--dry-run", "--all"]);

/**
 * B4: the shared flags keep one meaning, as far as `--help` shows it: the
 * short and long names stay paired, `-C`, `--timeout`, `--limit` and
 * `--color` take a value, and `--json`, `--dry-run`, `--all` and the others take none.
 */
const rule: Rule = {
  id: "B4",
  level: "MUST",
  async check(ctx) {
    const pages = (await ctx.helpTree()).filter(p => p.result.exitCode === 0);
    if (pages.length === 0) return skip(`${ctx.show(["--help"])} failed; no help to read`);
    const fails: Fails = [];
    const seen = new Set<string>();
    for (const page of pages) {
      const where = ctx.show([...page.path, "--help"]);
      for (const f of page.flags) {
        for (const [s, l] of PAIRS) {
          if (f.short === s && f.long && f.long !== l) fails.push(at(page.path, `${where}: ${s} is paired with ${f.long}, it means ${l}`));
          if (f.long === l && f.short && f.short !== s) fails.push(at(page.path, `${where}: ${l} is paired with ${f.short}, expected ${s}`));
        }
        if (f.short === "-C" && !f.takesValue) fails.push(at(page.path, `${where}: -C takes no value, expected -C <dir>`));
        if (f.long && TAKES_VALUE.has(f.long) && !f.takesValue) fails.push(at(page.path, `${where}: ${f.long} takes no value`));
        if (f.long && NO_VALUE.has(f.long) && f.takesValue) fails.push(at(page.path, `${where}: ${f.long} takes a value (${JSON.stringify(f.spec)})`));
        for (const n of [f.short, f.long]) if (n && (PAIRS.some(p => p.includes(n)) || TAKES_VALUE.has(n) || NO_VALUE.has(n) || n === "-C")) seen.add(n);
      }
    }
    const found = [...seen].sort().join(", ") || "none";
    return outcome(fails, [], `shared flags found (${found}) keep their meaning in ${pages.length} help pages`);
  },
};

export default rule;
