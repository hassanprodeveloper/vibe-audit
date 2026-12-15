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

  it("does not flag the function once EXECUTE is revoked from public, anon and authenticated", async () => {
    expect(await scan(fixture("supa-008/safe"))).toEqual([]);
  });
});
