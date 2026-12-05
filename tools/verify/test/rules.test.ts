import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigError, resolveConfig } from "../src/config";
import type { ConfigFile, Exception, RuleResult } from "../src/types";
import { verify } from "../src/verify";
import { BREAKS } from "./fixtures/acme";

const ACME = join(import.meta.dir, "fixtures", "acme.ts");
let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "acme-home-"));
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

function config(over: Partial<ConfigFile> = {}) {
  const full: ConfigFile = {
    bin: ACME,
    runner: "bun",
    brick: "acme",
    readCommands: ["status", "agent list", "agent show reviewer"],
    listCommand: "agent list",
    notFoundCommand: "agent show nobody",
    stateDirs: [home],
    sessionNoteCommand: "note",
    cwdDependent: true,
    timeoutMs: 2000,
    ...over,
  };
  for (const [k, v] of Object.entries(full)) if (v === undefined) delete (full as Record<string, unknown>)[k];
  return resolveConfig(full, import.meta.dir);
}

async function check(brk: string, ids?: string[], over: Partial<ConfigFile> = {}): Promise<RuleResult[]> {
  return (await report(brk, ids, over)).results;
}

async function report(brk: string, ids?: string[], over: Partial<ConfigFile> = {}) {
  return verify(config(over), { only: ids, env: { ...process.env, ACME_BREAK: brk, ACME_HOME: home } });
}

describe("the conforming fake", () => {
  test("passes every rule (H2 aside, which times bun's start) and is never written to", async () => {
    const results = await check("");
    const notPassing = results.filter(r => r.verdict !== "pass" && r.id !== "H2");
    expect(notPassing).toEqual([]);
    expect(results.map(r => r.id)).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "B1", "B4", "C1", "C2", "C3", "C4", "C5", "D1", "D2", "D3", "D4", "E1", "E3", "F1", "F5", "G1", "G4", "H2"]);
    expect(existsSync(join(home, "setup-ran"))).toBe(false);
  }, 60_000);
});

describe("each broken fake fails its rule", () => {
  for (const [brk, id] of Object.entries(BREAKS)) {
    test(`${id} fails on ${brk}`, async () => {
      const [r] = await check(brk, [id]);
      expect(r).toMatchObject({ id, verdict: "fail" });
    }, 30_000);
  }
});

describe("A4, a command that hangs", () => {
  test("fails the no-prompt rule within the timeout", async () => {
    const start = performance.now();
    const [r] = await check("hang", ["A4"], { timeoutMs: 1000 });
    expect(r!.verdict).toBe("fail");
    expect(r!.evidence).toBe("acme agent list: no exit after 1000 ms with stdin closed; killed (a prompt or a wait)");
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 30_000);
});

describe("C2 under a terminal", () => {
  test("a fake that colours a terminal despite NO_COLOR fails on the terminal case", async () => {
    const [r] = await check("ignores-no-color", ["C2"]);
    expect(r!.verdict).toBe("fail");
    expect(r!.evidence).toContain("on a terminal, NO_COLOR=1");
  }, 30_000);

  test("a fake that colours piped output fails on the pipe case", async () => {
    const [r] = await check("colour-when-piped", ["C2"]);
    expect(r!.evidence).toContain("piped");
  }, 30_000);
});

describe("skips", () => {
  test("rules that need a config value skip and say which", async () => {
    const results = await check("", ["A5", "C5", "D1", "D3", "F1", "G4"], {
      listCommand: undefined,
      notFoundCommand: undefined,
      stateDirs: undefined,
      sessionNoteCommand: undefined,
      cwdDependent: undefined,
    });
    const ev = Object.fromEntries(results.map(r => [r.id, r]));
    for (const r of results) expect(r.verdict).toBe("skip");
    expect(ev.A5!.evidence).toContain("cwdDependent");
    expect(ev.C5!.evidence).toContain("listCommand");
    expect(ev.D1!.evidence).toContain("notFoundCommand");
    expect(ev.D3!.evidence).toContain("notFoundCommand");
    expect(ev.F1!.evidence).toContain("stateDirs");
    expect(ev.G4!.evidence).toContain("sessionNoteCommand");
  }, 30_000);
});

describe("safety", () => {
  test("on a parser that ignores unknown flags, no rule runs a command the config does not name", async () => {
    await check("ignores-unknown-flags");
    expect(existsSync(join(home, "setup-ran"))).toBe(false);
  }, 60_000);

  test("probeAllCommands extends the unknown-flag probe to every command, writes included", async () => {
    await check("ignores-unknown-flags", ["A3"], { probeAllCommands: true });
    expect(existsSync(join(home, "setup-ran"))).toBe(true);
  }, 30_000);
});

describe("config", () => {
  test("rejects an unknown key, a wrong type and a missing bin", () => {
    expect(() => resolveConfig({ bin: ACME, readComands: [] }, import.meta.dir)).toThrow(ConfigError);
    expect(() => resolveConfig({ bin: ACME, readCommands: "status" }, import.meta.dir)).toThrow(ConfigError);
    expect(() => resolveConfig({ bin: "./no-such-bin" }, import.meta.dir)).toThrow(ConfigError);
  });

  test("defaults the brick to the bin's name and adds listCommand to the reads", () => {
    const c = resolveConfig({ bin: ACME, runner: "bun", readCommands: ["status"], listCommand: "agent list" }, import.meta.dir);
    expect(c.brick).toBe("acme");
    expect(c.cmd).toEqual(["bun", ACME]);
    expect(c.reads).toEqual([["status"], ["agent", "list"]]);
    expect(c.timeoutMs).toBe(5000);
  });
});

describe("exceptions", () => {
  const granted = (rule: string, command: string): Exception => ({
    rule,
    command,
    reason: "agent list waits for every host to answer",
    grantedBy: "the acme owner",
    grantedOn: "2026-12-05",
  });

  test("an exception for the failing rule and command makes the rule excepted, and says so", async () => {
    const rep = await report("hang", ["A4"], { timeoutMs: 1000, exceptions: [granted("A4", "agent list")] });
    expect(rep.results[0]!.verdict).toBe("excepted");
    expect(rep.results[0]!.evidence).toContain('exception for "agent list" applied: agent list waits for every host to answer');
    expect(rep.exceptions).toEqual([{ ...granted("A4", "agent list"), applied: true }]);
  }, 30_000);

  test("it covers the command under an alias too", async () => {
    const [r] = await check("hang", ["A4"], { timeoutMs: 1000, exceptions: [granted("A4", "agent ls")] });
    expect(r!.verdict).toBe("excepted");
  }, 30_000);

  test("it covers only its rule id", async () => {
    const rep = await report("hang", ["A4"], { timeoutMs: 1000, exceptions: [granted("A3", "agent list")] });
    expect(rep.results[0]!.verdict).toBe("fail");
    expect(rep.exceptions[0]!.applied).toBe(false);
  }, 30_000);

  test("it covers only its command", async () => {
    const rep = await report("hang", ["A4"], { timeoutMs: 1000, exceptions: [granted("A4", "status")] });
    expect(rep.results[0]!.verdict).toBe("fail");
    expect(rep.exceptions[0]!.applied).toBe(false);
  }, 30_000);

  test("a failure on another command still fails the rule", async () => {
    // Under this break, --no-such-flag exits 0 on the root and on every configured command.
    const rep = await report("ignores-unknown-flags", ["A3"], { exceptions: [granted("A3", "status")] });
    const r = rep.results[0]!;
    expect(r.verdict).toBe("fail");
    expect(r.evidence).not.toStartWith("acme status");
    expect(r.evidence).toContain('exception for "status" applied');
    expect(rep.exceptions[0]!.applied).toBe(true);
  }, 30_000);

  test("an incomplete or malformed entry is a config error", () => {
    const base = { bin: ACME, runner: "bun" };
    const full = granted("A4", "agent list");
    for (const k of Object.keys(full) as (keyof Exception)[]) {
      const { [k]: _, ...rest } = full;
      expect(() => resolveConfig({ ...base, exceptions: [rest] }, import.meta.dir)).toThrow(`exceptions[0]: ${k} is required`);
    }
    expect(() => resolveConfig({ ...base, exceptions: [{ ...full, grantedOn: "5 Dec 2026" }] }, import.meta.dir)).toThrow(ConfigError);
    expect(() => resolveConfig({ ...base, exceptions: [{ ...full, rule: "no-prompt" }] }, import.meta.dir)).toThrow(ConfigError);
    expect(() => resolveConfig({ ...base, exceptions: [{ ...full, scope: "all" }] }, import.meta.dir)).toThrow(ConfigError);
    expect(() => resolveConfig({ ...base, exceptions: full }, import.meta.dir)).toThrow(ConfigError);
  });
});

describe("stateDirs expansion", () => {
  const env = { HOME: "/home/tester", STATE: "/srv/state", SUB: "acme" };
  const dirs = (stateDirs: string[], e: Record<string, string | undefined> = env) =>
    resolveConfig({ bin: ACME, runner: "bun", stateDirs }, import.meta.dir, e).stateDirs;

  test("a leading ~ alone or ~/ is the home directory", () => {
    expect(dirs(["~", "~/x", "~/.local/state/acme"])).toEqual(["/home/tester", "/home/tester/x", "/home/tester/.local/state/acme"]);
  });

  test("with no env given, ~ is this process's HOME", () => {
    expect(resolveConfig({ bin: ACME, runner: "bun", stateDirs: ["~/x"] }, import.meta.dir).stateDirs).toEqual([join(homedir(), "x")]);
  });

  test("~user is left as written, so it resolves against the config's directory", () => {
    expect(dirs(["~other/x"])).toEqual([join(import.meta.dir, "~other", "x")]);
  });

  test("$VAR and ${VAR} expand, and an expanded absolute path stays absolute", () => {
    expect(dirs(["$STATE", "${STATE}/acme"])).toEqual(["/srv/state", "/srv/state/acme"]);
  });

  test("a variable in the middle of a path expands", () => {
    expect(dirs(["/var/lib/$SUB/state", "~/.cache/${SUB}-tools"])).toEqual(["/var/lib/acme/state", "/home/tester/.cache/acme-tools"]);
  });

  test("an expanded relative path resolves against the config's directory", () => {
    expect(dirs(["./$SUB"])).toEqual([join(import.meta.dir, "acme")]);
  });

  test("an unset variable is a config error naming the variable and the entry", () => {
    expect(() => dirs(["~/.cache/$NO_SUCH_VERIFY_VAR"])).toThrow(ConfigError);
    expect(() => dirs(["${NO_SUCH_VERIFY_VAR}/x"])).toThrow('stateDirs: "${NO_SUCH_VERIFY_VAR}/x" uses $NO_SUCH_VERIFY_VAR, which is not set');
  });

  test("other keys are not expanded", () => {
    expect(() => resolveConfig({ bin: "$STATE/acme" }, import.meta.dir, env)).toThrow(`bin not found: ${join(import.meta.dir, "$STATE/acme")}`);
  });
});
