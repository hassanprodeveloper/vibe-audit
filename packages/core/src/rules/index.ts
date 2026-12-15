import type { Finding } from "../types.js";
import type { Schema } from "../sql/schema.js";
import { supa008 } from "./supa008.js";
import { supa009 } from "./supa009.js";
import type { CodeRule } from "./code-helpers.js";
import { pay001 } from "./pay001.js";
import { pay003 } from "./pay003.js";
import { pay009 } from "./pay009.js";
import { edge001 } from "./edge001.js";
import { edge003 } from "./edge003.js";
import { supa007 } from "./supa007.js";
import { llm001 } from "./llm001.js";
import { llm002 } from "./llm002.js";
import { llm003 } from "./llm003.js";
import { pay006 } from "./pay006.js";
import { race001 } from "./race001.js";
import { race003 } from "./race003.js";
import { race005 } from "./race005.js";
import { pay008 } from "./pay008.js";

/** A rule that only needs the replayed database schema. */
export type SchemaRule = (schema: Schema) => Finding[];

/** Register new schema rules here, one line each. */
export const schemaRules: SchemaRule[] = [supa008, supa009];

/** Rules that work from code facts (handlers, calls, ordering). Register new ones here, one line each. */
export const codeRules: CodeRule[] = [pay001, pay003, pay009, edge001, edge003, supa007, llm001, llm002, llm003, pay006, race001, race003, race005, pay008];
