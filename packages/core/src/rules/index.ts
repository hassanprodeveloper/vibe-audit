import type { Finding } from "../types.js";
import type { Schema } from "../sql/schema.js";
import type { SourceFile } from "../source-files.js";
import { supa001 } from "./supa001.js";
import { supa002 } from "./supa002.js";
import { supa003 } from "./supa003.js";
import { supa005 } from "./supa005.js";
import { supa011 } from "./supa011.js";
import { supa012 } from "./supa012.js";
import { supa008, supa008Ownership } from "./supa008.js";
import { supa009 } from "./supa009.js";
import type { CodeRule } from "./code-helpers.js";
import type { ProjectRule } from "./project-rule.js";
import { next001 } from "./next001.js";
import { auth001 } from "./auth001.js";
import { auth002 } from "./auth002.js";
import { sec001 } from "./sec001.js";
import { sec002 } from "./sec002.js";
import { sec004 } from "./sec004.js";
import { sec006 } from "./sec006.js";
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
import { next002 } from "./next002.js";
import { next003 } from "./next003.js";
import { input001 } from "./input001.js";
import { pay010 } from "./pay010.js";
import { pay002 } from "./pay002.js";
import { pay004 } from "./pay004.js";
import { pay007 } from "./pay007.js";
import { race002 } from "./race002.js";
import { llm004 } from "./llm004.js";
import { pay005 } from "./pay005.js";

/** A rule that reads the replayed database schema and, optionally, application source files. */
export type SchemaRule = (schema: Schema, sourceFiles: SourceFile[]) => Finding[];

/** Register new schema rules here, one line each. */
export const schemaRules: SchemaRule[] = [supa001, supa002, supa003, supa005, supa008, supa008Ownership, supa009, supa011, supa012];

/** Rules that work from code facts (handlers, calls, ordering). Register new ones here, one line each. */
export const codeRules: CodeRule[] = [pay001, pay003, pay009, edge001, edge003, supa007, llm001, llm002, llm003, pay006, race001, race003, race005, pay008, next002, next003, input001, pay010, pay002, pay004, race002, llm004, pay005];

/** Rules that read any project file (secrets, env files, manifests). Register new ones here, one line each. */
export const projectRules: ProjectRule[] = [sec001, sec002, sec004, sec006, next001, auth001, auth002, pay007];
