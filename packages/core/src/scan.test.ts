import { describe, expect, it } from "vitest";
import { scan, scanWithDiagnostics } from "./index.js";
import { fixture } from "./test-helpers.js";

describe("projects without migrations", () => {
  it("reports no findings instead of failing", async () => {
    expect(await scan(fixture("no-migrations"))).toEqual([]);
  });
});

describe("scanWithDiagnostics", () => {
  it("reports an unparsable SQL statement as a diagnostic and still scans the rest", async () => {
    const { findings, diagnostics } = await scanWithDiagnostics(fixture("sql-parse-error"));

    expect(findings.map((f) => f.ruleId)).toEqual(["SUPA-008"]);
    expect(findings[0]?.line).toBe(8);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: "sql-parse-error",
      file: "supabase/migrations/20250101000000_credits.sql",
      line: 6,
    });
  });

  it("returns no diagnostics for clean projects and scan() stays findings-only", async () => {
    expect((await scanWithDiagnostics(fixture("supa-008/safe"))).diagnostics).toEqual([]);
    expect(await scan(fixture("sql-parse-error"))).toHaveLength(1);
  });
});

describe("finding enrichment", () => {
  it("adds whyItMatters and references from rule metadata", async () => {
    const [finding] = await scan(fixture("supa-008/vulnerable"));
    expect(finding?.whyItMatters).toMatch(/anon key/);
    expect(finding?.references).toContain("OWASP A01:2025");
  });
});

describe("calibration on findings", () => {
  it("attaches the rule's counterevidence and severity guidance to every finding", async () => {
    const { findings } = await scanWithDiagnostics(fixture("supa-008/vulnerable"));
    expect(findings.length).toBeGreaterThan(0);
    for (const f of findings) {
      expect(f.calibration?.counterevidence.length, f.ruleId).toBeGreaterThan(20);
      expect(f.calibration?.raiseWhen.length, f.ruleId).toBeGreaterThan(20);
    }
  });
});
