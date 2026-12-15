import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

describe("SUPA-008: credit RPC callable by anyone", () => {
  it("flags a SECURITY DEFINER function that changes credits when nothing revokes EXECUTE", async () => {
    const findings = await scanFor(fixture("supa-008/vulnerable"), "SUPA-008");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: "SUPA-008",
      severity: "critical",
      file: "supabase/migrations/20250101000000_credits.sql",
      line: 6,
    });
  });

  it("proposes a REVOKE statement that matches the function signature", async () => {
    const [finding] = await scanFor(fixture("supa-008/vulnerable"), "SUPA-008");

    expect(finding?.fix).toEqual({
      type: "sql",
      code: "revoke execute on function public.add_credits(uuid, integer) from public, anon, authenticated;",
    });
  });

  it("does not flag the function once EXECUTE is revoked from public, anon and authenticated", async () => {
    expect(await scanFor(fixture("supa-008/safe"), "SUPA-008")).toEqual([]);
  });
});
