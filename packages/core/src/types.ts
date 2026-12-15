export type Severity = "critical" | "high" | "medium" | "low";
export type Confidence = "high" | "medium" | "low";

export interface Finding {
  ruleId: string;
  severity: Severity;
  confidence: Confidence;
  /** Path relative to the scanned root, with forward slashes. */
  file: string;
  /** Where the facts came from. Absent means the project's source files and migrations. */
  source?: "live";
  /** 1-based line of the offending statement. */
  line: number;
  message: string;
  fix?: { type: "sql" | "ts"; code: string };
  /** Why the finding matters, in one or two sentences. Filled from rule metadata when absent. */
  whyItMatters?: string;
  /** Standards and documentation links (OWASP, CWE). Filled from rule metadata when absent. */
  references?: string[];
}

/** A problem with the tool run itself (not a defect in the scanned project). */
export interface Diagnostic {
  code: string;
  severity: "error" | "warning";
  /** Path relative to the scanned root, with forward slashes. */
  file: string;
  line: number;
  message: string;
}

export interface ScanResult {
  findings: Finding[];
  diagnostics: Diagnostic[];
}
