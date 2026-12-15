import { describe, expect, it } from "vitest";
import type { Finding } from "@hassanprodeveloper/core";
import { buildReport, parseReport, renderJson, riskScore } from "./index.js";

const f = (ruleId: string, severity: Finding["severity"], line = 1): Finding => ({
  ruleId, severity, confidence: "high", file: "a.sql", line, message: `${ruleId} message`,
});

describe("riskScore", () => {
  it("is a weighted sum: critical 10, high 5, medium 2, low 1", () => {
    expect(riskScore([])).toBe(0);
    expect(riskScore([f("A", "critical"), f("B", "high"), f("C", "medium"), f("D", "low")])).toBe(18);
    expect(riskScore([f("A", "critical"), f("A", "critical", 2)])).toBe(20);
  });
});

describe("JSON report", () => {
  const report = buildReport([f("A", "high"), f("B", "critical")], [{ code: "sql-parse-error", severity: "error", file: "x.sql", line: 3, message: "bad" }]);

  it("has a summary, stable finding ids and diagnostics", () => {
    expect(report.schemaVersion).toBe(1);
    expect(report.summary).toEqual({ total: 2, bySeverity: { critical: 1, high: 1, medium: 0, low: 0 }, riskScore: 15 });
    expect(report.findings[0]?.id).toMatch(/^[0-9a-f]{32}$/);
    expect(report.findings.map((x) => x.ruleId)).toEqual(["B", "A"]);
    expect(report.diagnostics).toHaveLength(1);
  });

  it("round-trips through renderJson and parseReport", () => {
    expect(parseReport(renderJson(report))).toEqual(report);
  });

  it("is byte-for-byte deterministic", () => {
    expect(renderJson(buildReport([f("B", "critical"), f("A", "high")], []))).toBe(renderJson(buildReport([f("A", "high"), f("B", "critical")], [])));
  });

  it("rejects input that is not a vibe-audit JSON report", () => {
    expect(() => parseReport("not json")).toThrow(/report/);
    expect(() => parseReport(JSON.stringify({ schemaVersion: 2 }))).toThrow(/report/);
    expect(() => parseReport(JSON.stringify({ schemaVersion: 1, findings: "x" }))).toThrow(/report/);
  });
});
