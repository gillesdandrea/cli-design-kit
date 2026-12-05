import type { Rule } from "../types";
import a1 from "./a1-help";
import a2 from "./a2-version";
import a3 from "./a3-usage-errors";
import a4 from "./a4-no-prompt";
import a5 from "./a5-directory";
import a6 from "./a6-bare";
import b1 from "./b1-names";
import b4 from "./b4-shared-flags";
import c1 from "./c1-stdout";
import c2 from "./c2-colour";
import c3 from "./c3-json";
import c4 from "./c4-schema";
import c5 from "./c5-listing";
import d1 from "./d1-text-errors";
import d2 from "./d2-json-errors";
import d3 from "./d3-exit-codes";
import d4 from "./d4-slug";
import e1 from "./e1-root-help";
import e3 from "./e3-ai-line";
import f1 from "./f1-reads-change-nothing";
import f5 from "./f5-status";
import g1 from "./g1-skill";
import g4 from "./g4-session-note";
import h2 from "./h2-speed";

/** Every rule, in the order of the report. */
export const rules: Rule[] = [a1, a2, a3, a4, a5, a6, b1, b4, c1, c2, c3, c4, c5, d1, d2, d3, d4, e1, e3, f1, f5, g1, g4, h2];
