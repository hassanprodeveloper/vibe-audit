import { sortFindings } from "@hassanprodeveloper/core";
import type { ScanReport } from "./report.js";

/** Plain-text terminal report (no colors, so output is stable in CI logs). */
export function renderPretty(report: ScanReport, options: { baselined?: number } = {}): string {
  const out: string[] = [];
  for (const f of sortFindings(report.findings)) {
    out.push(`${f.severity.toUpperCase().padEnd(8)} ${f.ruleId}  ${f.message}`);
    out.push(`         ${f.file}:${f.line}  (confidence: ${f.confidence})`);
    if (f.fix) out.push(`         Fix:`, ...f.fix.code.split("\n").map((l) => `           ${l}`));
    out.push("");
  }
  for (const d of report.diagnostics) out.push(`${d.severity.toUpperCase().padEnd(8)} ${d.code}  ${d.message}`, `         ${d.file}:${d.line}`, "");
  const { total, riskScore } = report.summary;
  out.push(total === 0 ? "No findings." : `${total} finding${total === 1 ? "" : "s"}.`);
  if (options.baselined) out.push(`${options.baselined} existing finding${options.baselined === 1 ? "" : "s"} hidden by the baseline.`);
  out.push(`Risk score: ${riskScore}`);
  if (report.diagnostics.length > 0) out.push(`${report.diagnostics.length} tool diagnostic${report.diagnostics.length === 1 ? "" : "s"}: results may be incomplete.`);
  return out.join("\n") + "\n";
}
