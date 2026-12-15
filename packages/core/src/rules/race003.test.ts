import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const race003 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "RACE-003");

describe("RACE-003: credit columns without CHECK (balance >= 0)", () => {
  it("flags balance columns created inline or by ALTER TABLE ADD COLUMN", async () => {
    const findings = await race003("race-003/vulnerable");

    expect(findings.map((f) => [f.file, f.line])).toEqual([
      ["supabase/migrations/20250101000000_credits.sql", 3],
      ["supabase/migrations/20250101000000_credits.sql", 12],
    ]);
    expect(findings.every((f) => f.severity === "medium" && f.fix?.type === "sql")).toBe(true);
    expect(findings[0]?.fix?.code).toBe("alter table public.user_credits add constraint user_credits_credits_balance_nonneg check (credits_balance >= 0);");
  });

  it("accepts inline, table-level and ALTER-added CHECKs and ignores ledgers and non-numeric columns", async () => {
    expect(await race003("race-003/safe")).toEqual([]);
  });
});
