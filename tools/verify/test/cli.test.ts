import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const CONFIG = join(import.meta.dir, "fixtures", "acme.json");

async function verifyCli(args: string[], env: Record<string, string> = {}) {
  const proc = Bun.spawn(["bun", join(ROOT, "src", "verify.ts"), ...args], {
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  return { code: await proc.exited, stdout, stderr };
}

describe("verify.ts", () => {
  test("exits 0 when no MUST rule fails", async () => {
    const r = await verifyCli([CONFIG]);
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/^24 rules: \d+ pass, 0 excepted, \d+ fail \(0 MUST, \d SHOULD\), 0 skip$/m);
  }, 60_000);

  test("exits 1 and reports A4 as failed when a command hangs", async () => {
    const r = await verifyCli([CONFIG], { ACME_BREAK: "hang" });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("A4  MUST   fail      acme agent list: no exit after 2000 ms with stdin closed; killed (a prompt or a wait)");
  }, 90_000);

  test("--json prints one report object", async () => {
    const r = await verifyCli([CONFIG, "--json"]);
    const report = JSON.parse(r.stdout);
    expect(report.schema).toBe("verify.report/1");
    expect(report.results).toHaveLength(24);
  }, 60_000);

  test("exits 2 on a usage or config error", async () => {
    expect((await verifyCli([])).code).toBe(2);
    expect((await verifyCli([CONFIG, "--nope"])).code).toBe(2);
    const missing = await verifyCli([join(import.meta.dir, "no-such.json")]);
    expect(missing.code).toBe(2);
    expect(missing.stderr).toContain("verify: config not found");
  });
});

describe("verify.ts with a declared exception", () => {
  const EXCEPTED = join(import.meta.dir, "fixtures", "acme-excepted.json");
  const SECTION_LINE =
    'A4  "agent list"  applied  reason: agent list waits for every host to answer; a --timeout flag is planned; granted by the acme owner on 2026-12-05';

  test("a hanging command covered by the exception: A4 excepted, exit 0, the exception listed last", async () => {
    const r = await verifyCli([EXCEPTED], { ACME_BREAK: "hang" });
    expect(r.code).toBe(0);
    expect(r.stdout).toContain(
      'A4  MUST   excepted  acme agent list: no exit after 2000 ms with stdin closed; killed (a prompt or a wait); exception for "agent list" applied:',
    );
    expect(r.stdout).toMatch(/^24 rules: \d+ pass, 1 excepted, 0 fail/m);
    expect(r.stdout.trimEnd().split("\n").slice(-2)).toEqual(["Declared exceptions:", SECTION_LINE]);
  }, 90_000);

  test("the same fake without the declaration: A4 fails, exit 1", async () => {
    const r = await verifyCli([CONFIG], { ACME_BREAK: "hang" });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("A4  MUST   fail      acme agent list: no exit after 2000 ms");
    expect(r.stdout.trimEnd().split("\n").at(-1)).toBe("Declared exceptions: none");
  }, 90_000);

  test("an exception that covers nothing is still listed, as not applied", async () => {
    const r = await verifyCli([EXCEPTED]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("A4  MUST   pass ");
    expect(r.stdout.trimEnd().split("\n").at(-1)).toBe(SECTION_LINE.replace("  applied  ", "  not applied  "));
  }, 60_000);

  test("a config with an incomplete exception exits 2", async () => {
    const dir = mkdtempSync(join(tmpdir(), "verify-cfg-"));
    const path = join(dir, "bad.json");
    writeFileSync(path, JSON.stringify({ bin: join(import.meta.dir, "fixtures", "acme.ts"), runner: "bun", exceptions: [{ rule: "A4", command: "init" }] }));
    const r = await verifyCli([path]);
    rmSync(dir, { recursive: true, force: true });
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("verify: exceptions[0]: reason is required");
  });
});

describe("verify.ts with stateDirs naming an unset variable", () => {
  test("exits 2 and names the variable and the entry", async () => {
    const dir = mkdtempSync(join(tmpdir(), "verify-cfg-"));
    const path = join(dir, "unset.json");
    writeFileSync(path, JSON.stringify({ bin: join(import.meta.dir, "fixtures", "acme.ts"), runner: "bun", stateDirs: ["$VERIFY_TEST_UNSET/acme"] }));
    const env = { ...process.env } as Record<string, string>;
    delete env.VERIFY_TEST_UNSET;
    const proc = Bun.spawn(["bun", join(ROOT, "src", "verify.ts"), path], { env, stdout: "pipe", stderr: "pipe" });
    const stderr = await new Response(proc.stderr).text();
    const code = await proc.exited;
    rmSync(dir, { recursive: true, force: true });
    expect(code).toBe(2);
    expect(stderr).toBe('verify: stateDirs: "$VERIFY_TEST_UNSET/acme" uses $VERIFY_TEST_UNSET, which is not set\n');
  });
});
