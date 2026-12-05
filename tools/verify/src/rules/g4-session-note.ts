import { at, ended, outcome, skip, snip } from "../check";
import type { Rule } from "../types";

const MAX_LINES = 10;

/**
 * G4: the session-start note is ten lines at most and ends with the pointer
 * to `--skill`. Runs `sessionNoteCommand` and reads its stdout as plain text.
 */
const rule: Rule = {
  id: "G4",
  level: "MUST",
  async check(ctx) {
    const cmd = ctx.config.sessionNoteCommand;
    if (!cmd) return skip("set sessionNoteCommand in the config (a brick with no session note has nothing to check)");
    const r = await ctx.run(cmd);
    const show = ctx.show(cmd);
    if (r.exitCode !== 0) return outcome([at(cmd, `${show}: ${ended(r, ctx.config.timeoutMs)}, stderr ${snip(r.stderr)}`)], [], "");
    const ls = r.stdout.replace(/\s+$/, "").split("\n");
    const last = ls.filter(l => l.trim() !== "").at(-1) ?? "";
    if (r.stdout.trim() === "") return outcome([at(cmd, `${show}: exit 0 with nothing on stdout`)], [], "");
    if (ls.length > MAX_LINES) return outcome([at(cmd, `${show}: ${ls.length} lines, more than ${MAX_LINES}`)], [], "");
    if (!last.includes(`${ctx.brick} --skill`)) return outcome([at(cmd, `${show}: last line ${snip(last)} does not point to \`${ctx.brick} --skill\``)], [], "");
    return { verdict: "pass", evidence: `${show}: ${ls.length} lines, ends ${snip(last)}` };
  },
};

export default rule;
