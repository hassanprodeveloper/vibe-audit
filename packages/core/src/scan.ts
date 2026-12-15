import { buildSchema } from "./sql/schema.js";
import { sanitizeMigrations } from "./sql/diagnostics.js";
import { schemaRules } from "./rules/index.js";
import { sortFindings } from "./order.js";
import { getRuleMetadata, referencesFor } from "./rules/metadata.js";
import type { Finding, ScanResult } from "./types.js";

function enrich(f: Finding): Finding {
  const meta = getRuleMetadata(f.ruleId);
  if (!meta) return f;
  return { ...f, whyItMatters: f.whyItMatters ?? meta.whyItMatters, references: f.references ?? referencesFor(f.ruleId) };
}

/** Scans a project and returns findings plus tool diagnostics (for example unparsable SQL statements). */
export async function scanWithDiagnostics(root: string): Promise<ScanResult> {
  const { root: scanRoot, diagnostics } = await sanitizeMigrations(root);
  const schema = await buildSchema(scanRoot);
  const findings = sortFindings(schemaRules.flatMap((rule) => rule(schema))).map(enrich);
  return { findings, diagnostics };
}

export async function scan(root: string): Promise<Finding[]> {
  return (await scanWithDiagnostics(root)).findings;
}
