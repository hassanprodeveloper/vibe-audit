import { runSchemaRules, type Finding, type Schema } from "@hassanprodeveloper/core";

/** Runs the schema rules on a live Schema, unchanged, and tags each finding with where it came from. */
export const liveFindings = (schema: Schema): Finding[] => runSchemaRules(schema).map((f) => ({ ...f, source: "live" as const }));
