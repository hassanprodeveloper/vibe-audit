export { scan, scanWithDiagnostics } from "./scan.js";
export { sortFindings } from "./order.js";
export type { Finding, Severity, Confidence, Diagnostic, ScanResult } from "./types.js";
export { applyConfig, parseConfig, type Config, type Profile } from "./config.js";
export { applySuppressions, SUPPRESSION_RULE_ID } from "./suppressions.js";
export { applyBaseline, createBaseline, fingerprint, parseBaseline, type Baseline } from "./baseline.js";
export { ruleMetadata, getRuleMetadata, referencesFor, type RuleMetadata } from "./rules/metadata.js";
export { renderRuleDoc } from "./rules/docs.js";
