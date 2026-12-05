/** Reading `--help` output: the commands it lists and the flags it documents. */

export type CommandEntry = { name: string; aliases: string[] };

export type FlagEntry = {
  short?: string;
  long?: string;
  takesValue: boolean;
  /** The flag part of the line, before the description. */
  spec: string;
};

/** Section headings whose indented lines are not commands. */
const NOT_COMMANDS = /usage|option|flag|argument|example|exit|environment|variable|see also|learn more|hint|note|value/i;

function isHeading(line: string): boolean {
  if (/^\s/.test(line) || line.trim() === "") return false;
  const t = line.trimEnd();
  if (t.endsWith(":") && t.length <= 60) return true;
  return /^[A-Z][A-Z0-9 -]+$/.test(t);
}

/**
 * The commands listed in a help text. A command line is indented by one to
 * four spaces, inside a section whose heading is not about options, usage,
 * arguments, examples or exit codes. Aliases follow the name after commas
 * (`list, ls`). The `help` command that parsers add is left out.
 */
export function parseCommands(text: string): CommandEntry[] {
  const out: CommandEntry[] = [];
  let section: string | null = null;
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    if (!/^\s/.test(line)) {
      section = isHeading(line) ? line : null;
      continue;
    }
    if (section === null || NOT_COMMANDS.test(section)) continue;
    const m = /^ {1,4}([A-Za-z][\w-]*)((?:\s*,\s*[A-Za-z][\w-]*)*)(?=\s{2,}\S|\s+[<\[]|\s*$)/.exec(line);
    if (!m) continue;
    const name = m[1]!;
    if (name === "help") continue;
    const aliases = (m[2] ?? "").split(",").map(s => s.trim()).filter(Boolean);
    out.push({ name, aliases });
  }
  return out;
}

/**
 * The flags documented in a help text: every indented line whose first word
 * starts with `-` followed by a letter or digit, or with `--`.
 */
export function parseFlags(text: string): FlagEntry[] {
  const out: FlagEntry[] = [];
  for (const line of text.split("\n")) {
    if (!/^\s+--?[A-Za-z0-9]/.test(line)) continue;
    const spec = line.trim().split(/\s{2,}/)[0]!;
    const short = /(?:^|[\s,])(-[A-Za-z0-9])(?=[\s,=<\[]|$)/.exec(spec)?.[1];
    const longMatch = /(--[A-Za-z0-9][\w-]*)/.exec(spec);
    const long = longMatch?.[1];
    // A value follows the last flag name: `<dir>`, `[<topic>]`, `=N`, or an upper-case word.
    const afterNames = spec.replace(/(?:^|[\s,])--?[A-Za-z0-9][\w-]*/g, "");
    const takesValue = /[<=\[]|(?:^|\s)[A-Z][A-Z_]+\b/.test(afterNames);
    out.push({ short, long, takesValue, spec });
  }
  return out;
}

/** Whether a help text documents the flag `-x` as a flag token. */
export function listsShortFlag(text: string, flag: string): boolean {
  const esc = flag.replace(/[-]/g, "\\-");
  return new RegExp(`(?:^|[\\s,\\[])${esc}(?=[\\s,=<\\]]|$)`, "m").test(text);
}
