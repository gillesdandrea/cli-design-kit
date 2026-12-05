import { at, escapeRe, outcome, readJson, skip, type Fails } from "../check";
import type { Rule } from "../types";

/** C4: every JSON object starts with `"schema": "<brick>.<command>/<n>"`. */
const rule: Rule = {
  id: "C4",
  level: "MUST",
  async check(ctx) {
    const reads = ctx.config.reads;
    if (reads.length === 0) return skip("set readCommands in the config");
    const fails: Fails = [];
    const gaps: string[] = [];
    const seen: string[] = [];
    for (const t of reads) {
      const args = [...t, "--json"];
      const j = await readJson(ctx, args);
      if (j.kind !== "object") {
        gaps.push(j.reason);
        continue;
      }
      const keys = Object.keys(j.value);
      const schema = j.value.schema;
      const path = await ctx.commandPath(t);
      const middle = path ? escapeRe(path.join(".")) : "[a-z0-9-]+(?:\\.[a-z0-9-]+)*";
      const want = new RegExp(`^${escapeRe(ctx.brick)}\\.${middle}/[1-9][0-9]*$`);
      const expected = `${ctx.brick}.${path ? path.join(".") : "<command>"}/<n>`;
      if (typeof schema !== "string") fails.push(at(args, `${ctx.show(args)}: no "schema" string in the object`));
      else if (keys[0] !== "schema") fails.push(at(args, `${ctx.show(args)}: "schema" is not the first field (first is ${JSON.stringify(keys[0])})`));
      else if (!want.test(schema)) fails.push(at(args, `${ctx.show(args)}: schema ${JSON.stringify(schema)}, expected ${JSON.stringify(expected)}`));
      else seen.push(schema);
    }
    return outcome(fails, gaps, seen.length > 0 ? `objects start with their schema id: ${seen.join(", ")}` : "");
  },
};

export default rule;
