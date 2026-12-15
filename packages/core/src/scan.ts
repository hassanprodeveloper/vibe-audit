import { buildSchema } from "./sql/schema.js";
import { schemaRules } from "./rules/index.js";
import { collectSourceFiles, type SourceFile } from "./source-files.js";
import type { Finding } from "./types.js";

export interface ScanOptions {
  /** Source files for rules that read code. When omitted, `src/**` and `supabase/functions/**` are read from `root`. */
  sourceFiles?: SourceFile[];
}

export async function scan(root: string, options: ScanOptions = {}): Promise<Finding[]> {
  const schema = await buildSchema(root);
  const sourceFiles = options.sourceFiles ?? (await collectSourceFiles(root));
  return schemaRules.flatMap((rule) => rule(schema, sourceFiles));
}
