import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay005 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-005");

describe("PAY-005: entitlement granted from a success page", () => {
  it("flags a success page that writes the plan because the page loaded", async () => {
    const findings = await pay005("pay-005/vulnerable");

    expect(findings.map((f) => f.file)).toEqual(["src/pages/PaymentSuccess.tsx"]);
    expect(findings[0]).toMatchObject({ severity: "medium", confidence: "medium", line: 11 });
  });

  it("does not fire on a success page that only shows a thank-you message", async () => {
    expect(await pay005("pay-005/must-not-fire-thank-you")).toEqual([]);
  });
});
