import { lstat, readFile, readdir, readlink } from "node:fs/promises";
import { join } from "node:path";
import { at, outcome, skip, type Fails } from "../check";
import type { Rule } from "../types";

const HASH_LIMIT = 8 * 1024 * 1024;

/** Every path under the directories, with what identifies its content. */
async function snapshot(dirs: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  async function walk(p: string): Promise<void> {
    let st;
    try {
      st = await lstat(p);
    } catch {
      out.set(p, "absent");
      return;
    }
    if (st.isSymbolicLink()) out.set(p, `link ${await readlink(p)}`);
    else if (st.isDirectory()) {
      out.set(p, "dir");
      for (const name of (await readdir(p)).sort()) await walk(join(p, name));
    } else if (st.isFile()) {
      const hash = st.size <= HASH_LIMIT ? Bun.hash(await readFile(p)).toString(16) : "";
      out.set(p, `file ${st.size} ${st.mtimeMs} ${hash}`);
    } else out.set(p, `other ${st.mtimeMs}`);
  }
  for (const d of dirs) await walk(d);
  return out;
}

function changed(a: Map<string, string>, b: Map<string, string>): string[] {
  const paths = new Set([...a.keys(), ...b.keys()]);
  return [...paths].filter(p => a.get(p) !== b.get(p)).sort();
}

/**
 * F1: reading changes nothing. Snapshots `stateDirs`, runs each read command
 * and `--help`, `--version`, `--skill`, and compares after each. Runs before
 * every other rule, so that no earlier probe hides a change.
 */
const rule: Rule = {
  id: "F1",
  level: "MUST",
  async check(ctx) {
    const dirs = ctx.config.stateDirs;
    if (!dirs || dirs.length === 0) return skip("set stateDirs in the config");
    const reads = [...ctx.config.reads, ["--help"], ["--version"], ["--skill"]];
    const fails: Fails = [];
    let before = await snapshot(dirs);
    for (const t of reads) {
      await ctx.run(t, { fresh: true });
      const after = await snapshot(dirs);
      const diff = changed(before, after);
      if (diff.length > 0) {
        const more = diff.length > 1 ? ` and ${diff.length - 1} more` : "";
        fails.push(at(t, `${ctx.show(t)} changed ${diff[0]}${more}`));
      }
      before = after;
    }
    return outcome(fails, [], `no change in ${dirs.join(", ")} after ${reads.length} reads`);
  },
};

export default rule;
