export type Level = "MUST" | "SHOULD" | "MAY";

/** `excepted`: the rule failed only on commands covered by a declared exception. It counts as a pass for the exit code. */
export type Verdict = "pass" | "fail" | "skip" | "excepted";

/** A failed probe. `args` is the command line it ran, or null when the failure is not about one command. */
export type Failure = { args: string[] | null; text: string };

/** What a rule returns: a verdict, one line of evidence, and on a failure every failed probe. */
export type Outcome = { verdict: Verdict; evidence: string; failures?: Failure[] };

export type RuleResult = { id: string; level: Level; verdict: Verdict; evidence: string };

/** A granted exception to one rule for one command, declared in the brick's config. */
export type Exception = { rule: string; command: string; reason: string; grantedBy: string; grantedOn: string };

export type Rule = {
  id: string;
  level: Level;
  check: (ctx: import("./context").Ctx) => Promise<Outcome>;
};

/** The config file as written. Every key is documented in the README. */
export type ConfigFile = {
  bin: string;
  runner?: string;
  brick?: string;
  readCommands?: string[];
  listCommand?: string;
  notFoundCommand?: string;
  stateDirs?: string[];
  sessionNoteCommand?: string;
  cwdDependent?: boolean;
  probeAllCommands?: boolean;
  timeoutMs?: number;
  exceptions?: Exception[];
};

/** The config after loading: paths resolved, commands split into words. */
export type Config = {
  /** The command that starts the brick: `[runner, bin]` or `[bin]`. */
  cmd: string[];
  brick: string;
  /** The read commands: `readCommands`, then `listCommand` when it is not already there. */
  reads: string[][];
  listCommand?: string[];
  notFoundCommand?: string[];
  sessionNoteCommand?: string[];
  stateDirs?: string[];
  cwdDependent?: boolean;
  probeAllCommands: boolean;
  timeoutMs: number;
  /** Each exception's command is normalised to its words joined by one space. */
  exceptions: Exception[];
};

export type RunResult = {
  /** The exit status, or null when the process did not exit by itself (timeout, signal, could not start). */
  exitCode: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
  /** Set when the process could not be started. */
  error?: string;
};

export type PtyResult =
  | { available: false; reason: string }
  | {
      available: true;
      /** stdout and stderr as the terminal received them. */
      output: string;
      exitCode: number | null;
      timedOut: boolean;
      durationMs: number;
    };
