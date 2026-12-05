import { existsSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, resolve } from "node:path";
import { words } from "./run";
import type { Config, ConfigFile, Exception } from "./types";

export class ConfigError extends Error {}

const KEYS: Record<keyof ConfigFile, "string" | "boolean" | "number" | "string[]" | "exceptions"> = {
  bin: "string",
  runner: "string",
  brick: "string",
  readCommands: "string[]",
  listCommand: "string",
  notFoundCommand: "string",
  stateDirs: "string[]",
  sessionNoteCommand: "string",
  cwdDependent: "boolean",
  probeAllCommands: "boolean",
  timeoutMs: "number",
  exceptions: "exceptions",
};

const EXCEPTION_KEYS = ["rule", "command", "reason", "grantedBy", "grantedOn"] as const;

/** Each exception must have all five keys, as non-empty strings, and nothing else. */
function checkExceptions(raw: unknown): Exception[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) throw new ConfigError("exceptions must be an array of objects");
  return raw.map((e, i) => {
    const where = `exceptions[${i}]`;
    if (typeof e !== "object" || e === null || Array.isArray(e)) throw new ConfigError(`${where} is not an object`);
    for (const k of Object.keys(e)) {
      if (!(EXCEPTION_KEYS as readonly string[]).includes(k)) throw new ConfigError(`${where}: unknown key ${JSON.stringify(k)}; the keys are ${EXCEPTION_KEYS.join(", ")}`);
    }
    for (const k of EXCEPTION_KEYS) {
      const v = (e as Record<string, unknown>)[k];
      if (typeof v !== "string" || v.trim() === "") throw new ConfigError(`${where}: ${k} is required, a non-empty string`);
    }
    const x = e as Exception;
    if (!/^[A-H][1-9]$/.test(x.rule)) throw new ConfigError(`${where}: rule ${JSON.stringify(x.rule)} is not a convention id such as A4`);
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x.grantedOn);
    const date = d ? new Date(`${x.grantedOn}T00:00:00Z`) : null;
    if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== x.grantedOn) {
      throw new ConfigError(`${where}: grantedOn must be a date, YYYY-MM-DD`);
    }
    return { rule: x.rule, command: words(x.command).join(" "), reason: x.reason, grantedBy: x.grantedBy, grantedOn: x.grantedOn };
  });
}

function check(raw: unknown): ConfigFile {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new ConfigError("the config is not a JSON object");
  const o = raw as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    const want = KEYS[k as keyof ConfigFile];
    if (!want) throw new ConfigError(`unknown key ${JSON.stringify(k)}; the keys are ${Object.keys(KEYS).join(", ")}`);
    if (want === "exceptions") continue;
    const ok =
      want === "string[]" ? Array.isArray(v) && v.every(x => typeof x === "string" && x.trim() !== "") : typeof v === want;
    if (!ok) throw new ConfigError(`${k} must be ${want === "string[]" ? "an array of non-empty strings" : `a ${want}`}`);
  }
  if (typeof o.bin !== "string" || o.bin === "") throw new ConfigError("bin is required");
  if (o.timeoutMs !== undefined && !((o.timeoutMs as number) > 0)) throw new ConfigError("timeoutMs must be above 0");
  for (const k of ["listCommand", "notFoundCommand", "sessionNoteCommand"] as const) {
    if (o[k] !== undefined && (o[k] as string).trim() === "") throw new ConfigError(`${k} must not be empty`);
  }
  if (o.brick !== undefined && !/^[a-z0-9][a-z0-9-]*$/.test(o.brick as string)) throw new ConfigError("brick must be lower-case words joined by hyphens");
  o.exceptions = checkExceptions(o.exceptions);
  return o as unknown as ConfigFile;
}

/** Resolves a config object. Relative paths are relative to `baseDir`, the config file's directory. */
export function resolveConfig(raw: unknown, baseDir: string): Config {
  const c = check(raw);
  let bin: string;
  if (isAbsolute(c.bin)) bin = c.bin;
  else if (c.bin.includes("/")) bin = resolve(baseDir, c.bin);
  else bin = Bun.which(c.bin) ?? resolve(baseDir, c.bin);
  if (!existsSync(bin) || !statSync(bin).isFile()) throw new ConfigError(`bin not found: ${bin}`);
  const cmd = c.runner ? [c.runner, bin] : [bin];
  const brick = c.brick ?? basename(bin).replace(/\.(?:[cm]?[jt]s|exe)$/, "");
  const reads = (c.readCommands ?? []).map(words);
  const listCommand = c.listCommand ? words(c.listCommand) : undefined;
  if (listCommand && !reads.some(r => r.join(" ") === listCommand.join(" "))) reads.push(listCommand);
  return {
    cmd,
    brick,
    reads,
    listCommand,
    notFoundCommand: c.notFoundCommand ? words(c.notFoundCommand) : undefined,
    sessionNoteCommand: c.sessionNoteCommand ? words(c.sessionNoteCommand) : undefined,
    stateDirs: c.stateDirs?.map(d => resolve(baseDir, d)),
    cwdDependent: c.cwdDependent,
    probeAllCommands: c.probeAllCommands ?? false,
    timeoutMs: c.timeoutMs ?? 5000,
    exceptions: c.exceptions ?? [],
  };
}

export async function loadConfig(path: string): Promise<Config> {
  const abs = resolve(path);
  const file = Bun.file(abs);
  if (!(await file.exists())) throw new ConfigError(`config not found: ${path}`);
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch (e) {
    throw new ConfigError(`config is not valid JSON: ${(e as Error).message}`);
  }
  return resolveConfig(raw, dirname(abs));
}
