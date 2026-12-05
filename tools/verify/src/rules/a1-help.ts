import { at, ended, outcome, snip, type Fails } from "../check";
import { listsShortFlag } from "../help";
import type { Rule } from "../types";

/** A1: `--help` and `-h` work on the root and on every command, in an empty directory. */
const rule: Rule = {
  id: "A1",
  level: "MUST",
  async check(ctx) {
    const pages = await ctx.helpTree();
    const fails: Fails = [];
    const bad = (args: string[], why: string) => fails.push(at(args, `${ctx.show(args)} (in an empty directory): ${why}`));
    for (const page of pages) {
      const long = [...page.path, "--help"];
      const r = page.result;
      if (r.exitCode !== 0) bad(long, `${ended(r, ctx.config.timeoutMs)}, stderr ${snip(r.stderr)}`);
      else if (r.stdout.trim() === "") bad(long, "exit 0 with nothing on stdout");
      // -h runs only where the help lists it: elsewhere -h may mean something else.
      if (!listsShortFlag(r.stdout, "-h")) {
        bad([...page.path, "-h"], `not run: ${ctx.show(long)} does not list -h`);
        continue;
      }
      const short = [...page.path, "-h"];
      const s = await ctx.run(short, { where: "empty" });
      if (s.exitCode !== 0) bad(short, `${ended(s, ctx.config.timeoutMs)}, stderr ${snip(s.stderr)}`);
      else if (s.stdout.trim() === "") bad(short, "exit 0 with nothing on stdout");
    }
    return outcome(fails, [], `--help and -h exit 0 with help on stdout, in an empty directory, on the root and ${pages.length - 1} commands`);
  },
};

export default rule;
