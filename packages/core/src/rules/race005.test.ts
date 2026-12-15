import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const race005 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "RACE-005");

describe("RACE-005: client-controlled credit mutation", () => {
  it("flags fail-open checks, body-supplied costs, browser balance writes and RPCs without a positive-amount guard", async () => {
    const findings = await race005("race-005/vulnerable");

    expect(findings.map((f) => [f.file, f.line])).toEqual([
      ["app/api/generate/route.ts", 9],
      ["app/api/generate/route.ts", 13],
      ["src/hooks/useCredits.ts", 4],
      ["src/hooks/useCredits.ts", 8],
      ["supabase/functions/spend/index.ts", 6],
      ["supabase/migrations/20250101000000_rpc.sql", 1],
    ]);
    expect(findings.every((f) => f.severity === "high")).toBe(true);
  });

  it("describes each variant and proposes a concrete fix", async () => {
    const findings = await race005("race-005/vulnerable");
    const byLine = (file: string, line: number) => findings.find((f) => f.file === file && f.line === line);

    expect(byLine("app/api/generate/route.ts", 9)?.message).toMatch(/fail.open|continues/i);
    expect(byLine("app/api/generate/route.ts", 13)?.message).toMatch(/request body/i);
    expect(byLine("src/hooks/useCredits.ts", 4)?.message).toMatch(/browser/i);
    expect(byLine("supabase/migrations/20250101000000_rpc.sql", 1)?.fix).toMatchObject({ type: "sql" });
    expect(byLine("supabase/migrations/20250101000000_rpc.sql", 1)?.fix?.code).toContain("p_amount <= 0");
    expect(byLine("app/api/generate/route.ts", 13)?.fix?.type).toBe("ts");
  });

  it("accepts server-side costs, fail-closed checks, read-only browser code and guarded RPCs", async () => {
    expect(await race005("race-005/safe")).toEqual([]);
  });
});
