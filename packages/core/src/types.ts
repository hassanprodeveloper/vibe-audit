export type Severity = "critical" | "high" | "medium" | "low";
export type Confidence = "high" | "medium" | "low";

export interface Finding {
  ruleId: string;
  severity: Severity;
  confidence: Confidence;
  /** Path relative to the scanned root, with forward slashes. */
  file: string;
  /** 1-based line of the offending statement. */
  line: number;
  message: string;
  fix?: { type: "sql" | "ts"; code: string };
}
