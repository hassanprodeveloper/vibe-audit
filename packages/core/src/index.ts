export { scan, scanWithDiagnostics } from "./scan.js";
export type { ScanOptions } from "./scan.js";
export type { SourceFile } from "./source-files.js";
export { sortFindings } from "./order.js";
export type { Finding, Severity, Confidence, Diagnostic, ScanResult } from "./types.js";
export { applyConfig, parseConfig, type ApplyConfigOptions, type Config, type Profile } from "./config.js";
export { applySuppressions, SUPPRESSION_RULE_ID } from "./suppressions.js";
export { applyBaseline, createBaseline, fingerprint, parseBaseline, type Baseline } from "./baseline.js";
export { calibration, getCalibration, SEVERITY_ANCHORS, type RuleCalibration } from "./rules/calibration.js";
export { ruleMetadata, getRuleMetadata, referencesFor, type RuleMetadata } from "./rules/metadata.js";
export { renderRuleDoc } from "./rules/docs.js";
export { schemaRules, type SchemaRule } from "./rules/index.js";
export type { Schema, TableDef, PolicyDef, FunctionDef, ViewDef, TriggerDef } from "./sql/schema.js";
export { defaultAcl, type Acl, type AclRole, type DefaultAclChange } from "./sql/acl.js";
export { exprFacts, mentionsAuthUid, columnRefs } from "./sql/ast.js";
export { parseExpression } from "./sql/expr.js";

import { schemaRules } from "./rules/index.js";
import { supa011 } from "./rules/supa011.js";
import { sortFindings } from "./order.js";
import { getRuleMetadata, referencesFor } from "./rules/metadata.js";
import { calibrationFor } from "./rules/calibration.js";
import type { Schema } from "./sql/schema.js";
import type { Finding } from "./types.js";

export { buildSchema } from "./sql/schema.js";

/** Adds the rule's `whyItMatters` and reference links from its metadata. */
export function enrichFinding(f: Finding): Finding {
  const meta = getRuleMetadata(f.ruleId);
  const calibration = f.calibration ?? calibrationFor(f.ruleId);
  return meta ? { ...f, whyItMatters: f.whyItMatters ?? meta.whyItMatters, references: f.references ?? referencesFor(f.ruleId), ...(calibration ? { calibration } : {}) } : f;
}

/** Runs every schema rule on a Schema built from any source (migrations or a live database) and enriches the findings. */
export function runSchemaRules(schema: Schema): Finding[] {
  // SUPA-011 compares source code with migrations, so it has no meaning for a live database.
  return sortFindings(schemaRules.filter((r) => r !== supa011).flatMap((rule) => rule(schema, []))).map(enrichFinding);
}

import { sanitizeMigrations } from "./sql/diagnostics.js";
import { buildSchema as replayMigrations } from "./sql/schema.js";
import type { Diagnostic } from "./types.js";

/** Replays a project's migrations into a Schema, skipping statements that do not parse (reported as diagnostics). */
export async function loadMigrationSchema(root: string): Promise<{ schema: Schema; diagnostics: Diagnostic[] }> {
  const { root: scanRoot, diagnostics } = await sanitizeMigrations(root);
  return { schema: await replayMigrations(scanRoot), diagnostics };
}
