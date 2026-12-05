import { defineCommand } from "citty";
import { lazyDatabase } from "../database";

const dbPath = `${process.env.HOME}/.config/demo-cli/profiles.sqlite`;
const db = lazyDatabase(dbPath, `CREATE TABLE IF NOT EXISTS profiles (name TEXT PRIMARY KEY, json TEXT)`);

export function loadProfile(name: string): Record<string, unknown> | null {
  const row = db().query<{ json: string }, [string]>(`SELECT json FROM profiles WHERE name = ?`).get(name);
  if (!row) return null;
  return JSON.parse(row.json) as Record<string, unknown>;
}

const dryRun = { type: "boolean", description: "Preview without changing profiles" } as const;

export default defineCommand({
  meta: { name: "profile", description: "Save / load named flag profiles", framework: true },
  subCommands: {
    save: defineCommand({
      meta: { name: "save", description: "Save a profile (--json '{\"data-source\":\"live\"}')" },
      args: {
        "dry-run": dryRun,
        name: { type: "positional", required: true },
        json: { type: "string", required: true, description: "Flag values as JSON" },
      },
      run({ args }) {
        const name = String(args.name);
        const json = String(args.json);
        try {
          JSON.parse(json);
        } catch {
          process.stderr.write(`error: --json is not valid JSON\n`);
          process.exit(2);
        }
        if (args["dry-run"]) {
          process.stdout.write(`would save profile ${name}\n`);
          return;
        }
        db().run(`INSERT OR REPLACE INTO profiles (name, json) VALUES (?, ?)`, [name, json]);
        process.stdout.write(`saved profile ${name}\n`);
      },
    }),
    list: defineCommand({
      meta: { name: "list", description: "List saved profiles", readOnly: true },
      run() {
        const rows = db().query<{ name: string }, []>(`SELECT name FROM profiles ORDER BY name`).all();
        for (const r of rows) process.stdout.write(`${r.name}\n`);
      },
    }),
    delete: defineCommand({
      meta: { name: "delete", description: "Delete a profile" },
      args: { "dry-run": dryRun, name: { type: "positional", required: true } },
      run({ args }) {
        if (args["dry-run"]) {
          process.stdout.write(`would delete profile ${args.name}\n`);
          return;
        }
        db().run(`DELETE FROM profiles WHERE name = ?`, [String(args.name)]);
      },
    }),
  },
});
