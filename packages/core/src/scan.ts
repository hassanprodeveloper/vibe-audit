import { analyzeProject } from "./ast/index.js";
import { buildSchema } from "./sql/schema.js";
import { sanitizeMigrations } from "./sql/diagnostics.js";
import { codeRules, projectRules, schemaRules } from "./rules/index.js";
import { collectProjectFiles, gitIgnoreMatcher } from "./project-files.js";
import { collectSourceFiles, type SourceFile } from "./source-files.js";
import { sortFindings } from "./order.js";
import { gitleaksFindings } from "./gitleaks.js";
import { readFile } from "node:fs/promises";
import { getRuleMetadata, referencesFor } from "./rules/metadata.js";
import { calibrationFor } from "./rules/calibration.js";
import type { Finding, ScanResult } from "./types.js";

export interface ScanOptions {
  /** Source files for rules that read code. When omitted, `src/**` and `supabase/functions/**` are read from `root`. */
  sourceFiles?: SourceFile[];
  /** Path of a gitleaks JSON or SARIF report to ingest as SEC-001 findings. gitleaks itself is never run. */
  gitleaksReport?: string | undefined;
}

const calibrationField = (f: Finding): Pick<Finding, "calibration"> => {
  const c = f.calibration ?? calibrationFor(f.ruleId);
  return c ? { calibration: c } : {};
};

function enrich(f: Finding): Finding {
  const meta = getRuleMetadata(f.ruleId);
  if (!meta) return f;
  return { ...f, whyItMatters: f.whyItMatters ?? meta.whyItMatters, references: f.references ?? referencesFor(f.ruleId), ...calibrationField(f) };
}

/** Scans a project and returns findings plus tool diagnostics (for example unparsable SQL statements). */
export async function scanWithDiagnostics(root: string, options: ScanOptions = {}): Promise<ScanResult> {
  const { root: scanRoot, diagnostics } = await sanitizeMigrations(root);
  const [schema, facts, sourceFiles, projectFiles] = await Promise.all([
    buildSchema(scanRoot),
    analyzeProject(root),
    options.sourceFiles ?? collectSourceFiles(root),
    collectProjectFiles(root),
  ]);
  const project = { root, files: projectFiles, facts, schema, isGitIgnored: gitIgnoreMatcher(projectFiles.find((f) => f.path === ".gitignore")?.text) };
  const leaks = options.gitleaksReport ? gitleaksFindings(await readFile(options.gitleaksReport, "utf8"), root) : [];
  const builtIn = [
    ...schemaRules.flatMap((rule) => rule(schema, sourceFiles)),
    ...codeRules.flatMap((rule) => rule(facts)),
    ...projectRules.flatMap((rule) => rule(project)),
  ];
  const seen = new Set(builtIn.map((f) => `${f.ruleId}:${f.file}:${f.line}`));
  const findings = sortFindings([...builtIn, ...leaks.filter((f) => !seen.has(`${f.ruleId}:${f.file}:${f.line}`))]).map(enrich);
  return { findings, diagnostics };
}

export async function scan(root: string, options: ScanOptions = {}): Promise<Finding[]> {
  return (await scanWithDiagnostics(root, options)).findings;
}
