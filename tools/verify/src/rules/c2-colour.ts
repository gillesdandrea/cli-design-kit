import { at, lines, outcome, parseJson, type Fails } from "../check";
import { findEscape, ptyAvailable } from "../run";
import type { Rule } from "../types";

/**
 * C2: text is the default when piped, with no escape codes; on a terminal,
 * no escape codes when NO_COLOR=1 or TERM=dumb. Probes `--help` and each read
 * command. The terminal half runs under a pseudo-terminal and skips when there is none.
 */
const rule: Rule = {
  id: "C2",
  level: "MUST",
  async check(ctx) {
    const targets = [["--help"], ...ctx.config.reads];
    const fails: Fails = [];
    const gaps: string[] = [];
    for (const t of targets) {
      const r = await ctx.run(t);
      const esc = findEscape(r.stdout + r.stderr);
      if (esc) fails.push(at(t, `${ctx.show(t)} piped, TERM=xterm-256color: escape code ${JSON.stringify(esc)} in the output`));
      const out = lines(r.stdout);
      if (t[0] !== "--help" && out.length > 0 && /^[\[{]/.test(out[0]!) && parseJson(r.stdout.trim()).ok) {
        fails.push(at(t, `${ctx.show(t)} piped, without --json: stdout is JSON, text is the default`));
      }
    }
    const pty = ptyAvailable();
    let timedOut = "";
    if (!pty.ok) gaps.push(`the terminal cases: ${pty.reason}`);
    else {
      const cases: [string, Record<string, string | undefined>][] = [
        ["NO_COLOR=1", { NO_COLOR: "1" }],
        ["TERM=dumb", { TERM: "dumb" }],
      ];
      for (const t of targets) {
        for (const [label, env] of cases) {
          const p = await ctx.pty(t, { env });
          if (!p.available) {
            gaps.push(`the terminal cases: ${p.reason}`);
            break;
          }
          const esc = findEscape(p.output);
          if (esc) fails.push(at(t, `${ctx.show(t)} on a terminal, ${label}: escape code ${JSON.stringify(esc)} in the output`));
          if (p.timedOut && !timedOut) timedOut = `; ${ctx.show(t)} did not exit on a terminal, its output so far was checked`;
        }
        if (gaps.length > 0) break;
      }
    }
    return outcome(fails, gaps, `no escape code in ${targets.length} commands piped, nor on a terminal with NO_COLOR=1 or TERM=dumb; text when piped${timedOut}`);
  },
};

export default rule;
