import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay009 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-009");

describe("PAY-009: 2xx after swallowing handler errors or running the handler after responding", () => {
  it("flags swallowed errors (Next), fire-and-forget handlers (Edge) and 200-in-catch (TanStack)", async () => {
    const findings = await pay009("pay-009/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/webhook/route.ts",
      "src/routes/api/stripe-webhook.ts",
      "supabase/functions/stripe-webhook/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "medium")).toBe(true);
    expect(findings[2]?.message).toMatch(/after|without waiting|fire/i);
  });

  it("accepts handlers that await the work, return 5xx or rethrow, and ignores best-effort side effects", async () => {
    expect(await pay009("pay-009/safe")).toEqual([]);
  });

  it("proposes returning a 5xx so Stripe retries", async () => {
    const [finding] = await pay009("pay-009/vulnerable");

    expect(finding?.fix?.code).toContain("500");
  });
});
