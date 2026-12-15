import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay006 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-006");

describe("PAY-006: amount, price or credit cost from the request body", () => {
  it("flags body-derived amounts and credit counts reaching Stripe in Edge, Next and TanStack handlers", async () => {
    const findings = await pay006("pay-006/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/pay/route.ts",
      "src/server/checkout.server.ts",
      "supabase/functions/create-checkout/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "critical" && f.fix?.type === "ts")).toBe(true);
    expect(findings[2]?.line).toBe(11);
  });

  it("accepts server catalogs, price-id maps and Stripe price lookups even when price_data is used", async () => {
    expect(await pay006("pay-006/safe")).toEqual([]);
  });
});
