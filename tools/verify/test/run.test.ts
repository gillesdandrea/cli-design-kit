import { describe, expect, test } from "bun:test";
import { findEscape, hasEscape, run, runPty, words } from "../src/run";

const opts = (timeoutMs = 5000) => ({ cwd: process.cwd(), env: { ...process.env } as Record<string, string>, timeoutMs });

describe("run", () => {
  // Defect 1 of the old runner: a kill on timeout made proc.exited resolve
  // normally, so the timeout was never reported.
  test("reports a command killed at the timeout as timed out", async () => {
    const start = performance.now();
    const r = await run(["bun", "-e", "await Bun.sleep(30000)"], opts(500));
    expect(r.timedOut).toBe(true);
    expect(r.exitCode).toBeNull();
    expect(performance.now() - start).toBeLessThan(5000);
  });

  test("reports a command that exits by itself with its status", async () => {
    const r = await run(["bun", "-e", "console.log('out'); console.error('err'); process.exit(3)"], opts());
    expect(r).toMatchObject({ timedOut: false, exitCode: 3, stdout: "out\n", stderr: "err\n" });
  });

  test("closes stdin: a command reading it gets end of file at once", async () => {
    const r = await run(["bun", "-e", "console.log((await Bun.stdin.text()).length)"], opts(3000));
    expect(r.timedOut).toBe(false);
    expect(r.stdout.trim()).toBe("0");
  });

  test("reports a command that cannot start", async () => {
    const r = await run(["/no/such/binary"], opts());
    expect(r.error).toBeDefined();
    expect(r.exitCode).toBeNull();
  });
});

describe("escape codes", () => {
  // Defect 2 of the old runner: test() on a /g regex kept lastIndex and missed every other call.
  test("are found on every call, not every other call", () => {
    const s = "\x1b[1mbold\x1b[0m";
    for (let i = 0; i < 5; i++) expect(hasEscape(s)).toBe(true);
    expect(["a \x1b[31mred", "b \x1b[32mgreen", "c \x1b[2K"].map(hasEscape)).toEqual([true, true, true]);
  });

  test("covers colour, cursor movement and OSC sequences, and nothing else", () => {
    expect(findEscape("x\x1b[38;5;208my")).toBe("\x1b[38;5;208m");
    expect(findEscape("\x1b[2A")).toBe("\x1b[2A");
    expect(findEscape("\x1b]8;;https://a\x07link")).toBe("\x1b]8;;https://a\x07");
    expect(hasEscape("plain [1m text")).toBe(false);
  });
});

describe("runPty", () => {
  // Defect 3 of the old runner: nothing ran under a terminal.
  test("runs a command that sees a terminal on stdin, stdout and stderr", async () => {
    const p = await runPty(["bun", "-e", "console.log([process.stdin.isTTY, process.stdout.isTTY, process.stderr.isTTY].join(' '), process.env.NO_COLOR)"], {
      ...opts(),
      env: { ...process.env, NO_COLOR: "1" } as Record<string, string>,
    });
    expect(p.available).toBe(true);
    if (!p.available) return;
    expect(p.output).toContain("true true true 1");
    expect(p.exitCode).toBe(0);
    expect(p.timedOut).toBe(false);
  });

  test("times out a command waiting on the terminal", async () => {
    const p = await runPty(["bun", "-e", "for await (const l of console) break"], opts(500));
    expect(p.available).toBe(true);
    if (p.available) expect(p.timedOut).toBe(true);
  });
});

describe("words", () => {
  test("splits on spaces and keeps quoted words together", () => {
    expect(words("config show")).toEqual(["config", "show"]);
    expect(words(`agent show "a b" 'c d'`)).toEqual(["agent", "show", "a b", "c d"]);
    expect(words(`x a"b c"d`)).toEqual(["x", "ab cd"]);
  });
});
