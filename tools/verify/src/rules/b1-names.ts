import { at, outcome, skip, type Fails } from "../check";
import type { Rule } from "../types";

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** B1: commands and flags are lower-case words joined by hyphens, over the `--help` of every command. */
const rule: Rule = {
  id: "B1",
  level: "MUST",
  async check(ctx) {
    const pages = (await ctx.helpTree()).filter(p => p.result.exitCode === 0);
    if (pages.length === 0) return skip(`${ctx.show(["--help"])} failed; no help to read`);
    const fails: Fails = [];
    const names = new Set<string>();
    const flags = new Set<string>();
    for (const page of pages) {
      const where = ctx.show([...page.path, "--help"]);
      for (const c of page.commands) {
        for (const n of [c.name, ...c.aliases]) {
          if (names.has(n)) continue;
          names.add(n);
          if (!NAME.test(n)) fails.push(at(page.path, `${where}: command ${JSON.stringify(n)} is not lower-case words joined by hyphens`));
        }
      }
      for (const f of page.flags) {
        if (!f.long || flags.has(f.long)) continue;
        flags.add(f.long);
        if (!NAME.test(f.long.slice(2))) fails.push(at(page.path, `${where}: flag ${f.long} is not lower-case words joined by hyphens`));
      }
    }
    return outcome(fails, [], `${names.size} command names and ${flags.size} long flags in ${pages.length} help pages are lower-case words joined by hyphens`);
  },
};

export default rule;
