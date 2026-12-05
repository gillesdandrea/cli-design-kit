import { at, outcome, readJson, skip, type Fails } from "../check";
import type { Rule } from "../types";

/**
 * C5: a listing is `{"schema": …, "items": […]}`; `"incomplete": true` comes
 * with a `reason`, `"truncated": true` with `next`. Needs `listCommand`.
 */
const rule: Rule = {
  id: "C5",
  level: "MUST",
  async check(ctx) {
    const list = ctx.config.listCommand;
    if (!list) return skip("set listCommand in the config");
    const args = [...list, "--json"];
    const j = await readJson(ctx, args);
    if (j.kind === "bad") return outcome([at(args, j.reason)], [], "");
    if (j.kind === "none") return skip(j.reason);
    const o = j.value;
    const cmd = ctx.show(args);
    const fails: Fails = [];
    if (typeof o.schema !== "string") fails.push(at(args, `${cmd}: no "schema" string`));
    if (!Array.isArray(o.items)) fails.push(at(args, `${cmd}: no "items" array (fields: ${Object.keys(o).join(", ")})`));
    for (const flag of ["incomplete", "truncated"]) {
      if (flag in o && typeof o[flag] !== "boolean") fails.push(at(args, `${cmd}: "${flag}" is not a boolean`));
    }
    if (o.incomplete === true && typeof o.reason !== "string") fails.push(at(args, `${cmd}: "incomplete": true with no "reason"`));
    if (o.truncated === true && !Array.isArray(o.next)) fails.push(at(args, `${cmd}: "truncated": true with no "next"`));
    const n = Array.isArray(o.items) ? o.items.length : 0;
    return outcome(fails, [], `${cmd}: {"schema": ${JSON.stringify(o.schema)}, "items": [${n} item${n === 1 ? "" : "s"}]}`);
  },
};

export default rule;
