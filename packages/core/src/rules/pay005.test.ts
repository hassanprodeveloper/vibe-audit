import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay005 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-005");

describe("PAY-005: entitlement granted from a success page", () => {
  it("flags a success page that writes the plan because the page loaded", async () => {
    const findings = await pay005("pay-005/vulnerable");

    expect(findings.map((f) => f.file)).toContain("src/pages/PaymentSuccess.tsx");
    expect(findings.find((f) => f.file === "src/pages/PaymentSuccess.tsx")).toMatchObject({ severity: "medium", confidence: "medium", line: 11 });
  });

  it("flags success routes and Edge Functions that grant from query params or a session id that is never looked up", async () => {
    const findings = await pay005("pay-005/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/checkout/success/route.ts",
      "src/pages/PaymentSuccess.tsx",
      "supabase/functions/checkout-complete/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "medium" && f.confidence === "medium")).toBe(true);
  });

  it("accepts handlers that retrieve the Checkout Session from Stripe and check payment_status", async () => {
    expect(await pay005("pay-005/safe-retrieve-session")).toEqual([]);
  });

  it("accepts grants made only in the verified webhook path, with a display-only success page", async () => {
    expect(await pay005("pay-005/safe-webhook-grants")).toEqual([]);
  });

  it("does not fire on a success page that only shows a thank-you message", async () => {
    expect(await pay005("pay-005/must-not-fire-thank-you")).toEqual([]);
  });
});

describe("PAY-005: shapes that must not fire", () => {
  it("does not fire on success routes that only read state, or Lovable-style handlers that list subscriptions at Stripe", async () => {
    expect(await pay005("pay-005/must-not-fire-status-read")).toEqual([]);
  });
});
