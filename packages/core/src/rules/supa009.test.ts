import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

describe("SUPA-009: owner-writable privileged columns", () => {
  it("flags an owner-scoped UPDATE policy on a table that stores credits and plan", async () => {
    const findings = await scan(fixture("supa-009/vulnerable"));

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: "SUPA-009",
      severity: "critical",
      file: "supabase/migrations/20250101000000_profiles.sql",
      line: 10,
    });
    expect(findings[0]?.message).toContain("credits");
    expect(findings[0]?.message).toContain("plan");
  });

  it.each([
    ["pins credits and plan in WITH CHECK", "supa-009/safe-pinned-with-check"],
    ["revokes column-level UPDATE on credits and plan", "supa-009/safe-column-revoke"],
    ["guards the columns with a BEFORE UPDATE trigger", "supa-009/safe-guard-trigger"],
    ["has no owner UPDATE policy at all", "supa-009/safe-no-owner-update"],
  ])("does not flag a table that %s", async (_label, dir) => {
    expect(await scan(fixture(dir))).toEqual([]);
  });
});
