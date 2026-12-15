import { describe, expect, it } from "vitest";
import { buildReport, renderPretty } from "./index.js";

describe("renderPretty", () => {
  it("shows findings with location, fix and totals", () => {
    const text = renderPretty(buildReport([{ ruleId: "SUPA-008", severity: "critical", confidence: "high", file: "a.sql", line: 3, message: "bad", fix: { type: "sql", code: "revoke x;" } }]));
    expect(text).toMatch(/CRITICAL\s+SUPA-008\s+bad/);
    expect(text).toContain("a.sql:3");
    expect(text).toContain("revoke x;");
    expect(text).toMatch(/1 finding\.\nRisk score: 10/);
  });

  it("mentions the baseline and diagnostics", () => {
    const text = renderPretty(buildReport([], [{ code: "sql-parse-error", severity: "error", file: "a.sql", line: 1, message: "m" }]), { baselined: 2 });
    expect(text).toMatch(/2 existing findings hidden by the baseline/);
    expect(text).toMatch(/results may be incomplete/);
  });
});
