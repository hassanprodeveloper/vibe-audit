import { describe, expect, it } from "vitest";
import { enrichFinding, type Finding } from "@hassanprodeveloper/core";
import { buildReport, compareReports, renderComparisonMarkdown, renderMarkdown } from "./index.js";

const f = (ruleId: string, severity: Finding["severity"], line: number, extra: Partial<Finding> = {}): Finding => ({
  ruleId, severity, confidence: "high", file: "supabase/migrations/1.sql", line, message: `${ruleId} problem`, ...extra,
});

const report = buildReport([
  f("SUPA-008", "critical", 6, { fix: { type: "sql", code: "revoke execute on function public.add_credits(uuid, integer) from public;" } }),
  f("SUPA-009", "critical", 20),
]);

describe("renderMarkdown", () => {
  const md = renderMarkdown(report);

  it("has the report sections in order", () => {
    const order = ["# ", "## Executive summary", "## Risk score", "## Findings", "## Finding details", "## Disclaimer"].map((h) => md.indexOf(h));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("states totals and the risk score", () => {
    expect(md).toMatch(/2 findings/);
    expect(md).toMatch(/\*\*Risk score: 20\*\*/);
  });

  it("lists findings in a table with location", () => {
    expect(md).toMatch(/\| 1 \| Critical \| SUPA-008 \|.*supabase\/migrations\/1\.sql:6/);
  });

  it("gives evidence, fix and references for each finding", () => {
    expect(md).toMatch(/### 1\. SUPA-008/);
    expect(md).toContain("`supabase/migrations/1.sql:6`");
    expect(md).toContain("```sql\nrevoke execute on function");
    expect(md).toMatch(/Why it matters/);
    expect(md).toMatch(/OWASP A01:2025/);
  });

  it("ends with a disclaimer and a call-to-action slot that can be filled", () => {
    expect(md).toMatch(/does not prove|not a guarantee/i);
    expect(md).toContain("<!-- cta -->");
    expect(renderMarkdown(report, { cta: "Book a hardening call: example.com" })).toContain("Book a hardening call: example.com");
  });

  it("handles a clean scan", () => {
    expect(renderMarkdown(buildReport([]))).toMatch(/No findings/);
  });

  it("lists tool diagnostics when the scan was incomplete", () => {
    const withDiag = buildReport([], [{ code: "sql-parse-error", severity: "error", file: "x.sql", line: 3, message: "bad statement" }]);
    expect(renderMarkdown(withDiag)).toMatch(/Scan diagnostics[\s\S]*x\.sql:3/);
  });
});

describe("compareReports", () => {
  const before = buildReport([f("A", "critical", 1), f("B", "high", 2), f("C", "low", 3)]);
  const after = buildReport([f("B", "high", 40), f("D", "medium", 4)]);

  it("splits findings into resolved, new and unchanged (line shifts do not matter)", () => {
    const c = compareReports(before, after);
    expect(c.resolved.map((x) => x.ruleId)).toEqual(["A", "C"]);
    expect(c.new.map((x) => x.ruleId)).toEqual(["D"]);
    expect(c.unchanged.map((x) => x.ruleId)).toEqual(["B"]);
    expect(c.scoreBefore).toBe(16);
    expect(c.scoreAfter).toBe(7);
    expect(c.scoreDelta).toBe(-9);
  });

  it("renders a before/after markdown summary", () => {
    const md = renderComparisonMarkdown(compareReports(before, after));
    expect(md).toMatch(/Risk score: 16 -> 7 \(-9\)/);
    expect(md).toMatch(/## Resolved \(2\)/);
    expect(md).toMatch(/## New \(1\)/);
    expect(md).toMatch(/## Unchanged \(1\)/);
  });
});

describe("renderMarkdown calibration", () => {
  it("shows counterevidence and severity guidance for each finding", () => {
    const md = renderMarkdown(buildReport([enrichFinding(f("SUPA-008", "critical", 6))]));
    expect(md).toContain("**Counterevidence.**");
    expect(md).toContain("Raise it when:");
    expect(md).toContain("Lower it when:");
  });
});
