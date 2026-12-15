import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay008 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-008");

describe("PAY-008: paywall enforced only in client code", () => {
  it("flags a plan check in the browser while the paid table is readable through the Supabase client", async () => {
    const findings = await pay008("pay-008/vulnerable");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "medium", confidence: "medium", file: "src/pages/Premium.tsx", line: 13 });
    expect(findings[0]?.fix?.type).toBe("sql");
    expect(findings[0]?.fix?.code).toContain("premium_reports");
  });

  it("accepts entitlement-aware policies, server-fetched data and gates over entitlement tables", async () => {
    expect(await pay008("pay-008/safe")).toEqual([]);
  });
});
