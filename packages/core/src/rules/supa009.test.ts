import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

describe("SUPA-009: owner-writable privileged columns", () => {
  it("flags an owner-scoped UPDATE policy on a table that stores credits and plan", async () => {
    const findings = await scanFor(fixture("supa-009/vulnerable"), "SUPA-009");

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
    ["revokes table-level UPDATE and grants UPDATE only on harmless columns", "supa-009/safe-table-revoke-column-grant"],
  ])("does not flag a table that %s", async (_label, dir) => {
    expect(await scanFor(fixture(dir), "SUPA-009")).toEqual([]);
  });

  it("proposes a column-level grant that leaves out the privileged columns", async () => {
    const [finding] = await scanFor(fixture("supa-009/vulnerable"), "SUPA-009");

    expect(finding?.fix).toEqual({
      type: "sql",
      code: [
        "revoke update on public.profiles from authenticated;",
        "grant update (display_name) on public.profiles to authenticated;",
        "-- credits and plan should only change through a service_role function or webhook.",
      ].join("\n"),
    });
  });

  describe("tightened heuristics", () => {
    const run = (name: string) => scanFor(fixture(`supa-009-tightened/${name}`), "SUPA-009");

    it("does not let a BEFORE UPDATE trigger that ignores the privileged column suppress the finding", async () => {
      const findings = await run("unrelated-trigger");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.confidence).toBe("medium");
      expect(findings[0]?.message).toContain("trigger");
    });

    it("flags an owner INSERT policy that does not pin the privileged column", async () => {
      const findings = await run("insert-policy");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.message).toContain("credits");
    });

    it("does not flag an INSERT policy that pins credits and plan in WITH CHECK", async () => {
      expect(await run("safe-insert-pinned")).toEqual([]);
    });

    it("flags a FOR ALL owner policy", async () => {
      expect(await run("for-all")).toHaveLength(1);
    });

    it("knows is_admin, is_premium, subscription_tier and subscription_status", async () => {
      const [finding] = await run("more-names");

      for (const column of ["is_admin", "is_premium", "subscription_tier", "subscription_status"]) {
        expect(finding?.message).toContain(column);
      }
    });

    it("does not treat stripe_customer_id as privileged", async () => {
      expect(await run("safe-stripe-customer-id")).toEqual([]);
    });
  });

  it("still flags a column grant that includes a privileged column", async () => {
    const findings = await scanFor(fixture("supa-009/vulnerable-column-grant-includes-privileged"), "SUPA-009");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.message).toContain("plan");
    expect(findings[0]?.message).not.toContain("credits");
  });
});
