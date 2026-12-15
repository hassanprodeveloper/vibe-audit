import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay004 = async (name: string) => (await scan(fixture(`pay-004/${name}`))).filter((f) => f.ruleId === "PAY-004");

describe("PAY-004: Stripe create without idempotencyKey (Tier 3)", () => {
  it("flags a Stripe create call with no idempotencyKey option", async () => {
    const [finding, ...rest] = await pay004("vulnerable");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ severity: "low", file: "app/api/checkout/route.ts", line: 7 });
    expect(finding?.fix?.code).toContain("idempotencyKey");
  });

  it("accepts creates with an idempotencyKey and ignores reads", async () => {
    expect(await pay004("safe")).toEqual([]);
  });
});
