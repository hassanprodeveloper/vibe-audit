import { fingerprint, sortFindings, type Diagnostic, type Finding, type Severity } from "@vibe-sentinel/core";

export const TOOL_NAME = "vibe-sentinel";
export const TOOL_VERSION = "0.0.0";

/**
 * Risk score: a simple weighted sum of finding severities. Each critical finding adds 10, high 5,
 * medium 2 and low 1. There is no cap and confidence is not weighted, so the number is easy to
 * explain and to compare between two scans of the same project. It is a triage aid, not a measure
 * of probability or loss.
 */
export const SEVERITY_WEIGHTS: Record<Severity, number> = { critical: 10, high: 5, medium: 2, low: 1 };

export const riskScore = (findings: readonly Pick<Finding, "severity">[]): number =>
  findings.reduce((sum, f) => sum + SEVERITY_WEIGHTS[f.severity], 0);

export type ReportFinding = Finding & { /** Stable fingerprint, the same value baselines use. */ id: string };

export interface ScanReport {
  schemaVersion: 1;
  tool: { name: string; version: string };
  summary: { total: number; bySeverity: Record<Severity, number>; riskScore: number };
  findings: ReportFinding[];
  diagnostics: Diagnostic[];
}

export function buildReport(findings: readonly Finding[], diagnostics: readonly Diagnostic[] = []): ScanReport {
  const sorted = sortFindings(findings);
  const bySeverity: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of sorted) bySeverity[f.severity]++;
  return {
    schemaVersion: 1,
    tool: { name: TOOL_NAME, version: TOOL_VERSION },
    summary: { total: sorted.length, bySeverity, riskScore: riskScore(sorted) },
    findings: sorted.map((f) => ({ id: fingerprint(f), ...f })),
    diagnostics: [...diagnostics],
  };
}

export const renderJson = (report: ScanReport): string => JSON.stringify(report, null, 2) + "\n";

/** Parses the output of `scan --format json`. Throws an Error with a readable message. */
export function parseReport(text: string): ScanReport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("not a vibe-sentinel JSON report: invalid JSON");
  }
  const r = data as Partial<ScanReport> | null;
  if (!r || r.schemaVersion !== 1 || !Array.isArray(r.findings) || !r.summary) {
    throw new Error("not a vibe-sentinel JSON report (expected schemaVersion 1 from `scan --format json`)");
  }
  return { ...(r as ScanReport), diagnostics: r.diagnostics ?? [] };
}
