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

/** A rule that reads the replayed database schema and, optionally, application source files. */
export type SchemaRule = (schema: Schema, sourceFiles: SourceFile[]) => Finding[];

/** Register new schema rules here, one line each. */
export const schemaRules: SchemaRule[] = [supa001, supa002, supa003, supa005, supa008, supa008Ownership, supa009, supa011, supa012];
