import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { scan } from "./index.js";

const fixture = (name: string) =>
  fileURLToPath(new URL(`../../../fixtures/${name}`, import.meta.url));

describe("SUPA-008: credit RPC callable by anyone", () => {
  it("flags a SECURITY DEFINER function that changes credits when nothing revokes EXECUTE", async () => {
    const findings = await scan(fixture("supa-008/vulnerable"));

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: "SUPA-008",
      severity: "critical",
      file: "supabase/migrations/20250101000000_credits.sql",
      line: 6,
    });
  });

  it("proposes a REVOKE statement that matches the function signature", async () => {
    const [finding] = await scan(fixture("supa-008/vulnerable"));

    expect(finding?.fix).toEqual({
      type: "sql",
      code: "revoke execute on function public.add_credits(uuid, integer) from public, anon, authenticated;",
    });
  });

  it("does not flag the function once EXECUTE is revoked from public, anon and authenticated", async () => {
    expect(await scan(fixture("supa-008/safe"))).toEqual([]);
  });
});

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
});

