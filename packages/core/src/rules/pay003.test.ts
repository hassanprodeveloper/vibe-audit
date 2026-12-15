import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay003 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-003");

describe("PAY-003: credit grant without event-level dedupe", () => {
  it("flags grants that never record the Stripe event in Next routes, Edge Functions and TanStack routes", async () => {
    const findings = await pay003("pay-003/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/webhook/route.ts",
      "src/routes/api/stripe-webhook.ts",
      "supabase/functions/stripe-webhook/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "high" && f.confidence === "high")).toBe(true);
    expect(findings[0]?.line).toBe(13);
  });

  it("accepts event.id unique-insert with 23505, ledger keys, session id upserts and RPC-internal idempotency keys", async () => {
    expect(await pay003("pay-003/safe")).toEqual([]);
  });

  it("reports check-then-act dedupe with medium confidence", async () => {
    const findings = await pay003("pay-003/check-then-act");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ confidence: "medium", severity: "high" });
    expect(findings[0]?.message).toMatch(/race/i);
  });

  it("does not fire on natural-idempotent state sync that grants no credits", async () => {
    expect(await pay003("pay-003/state-sync")).toEqual([]);
  });

  it("proposes an insert-first dedupe fix", async () => {
    const [finding] = await pay003("pay-003/vulnerable");

    expect(finding?.fix?.type).toBe("ts");
    expect(finding?.fix?.code).toContain("23505");
  });
});

describe("PAY-003: shapes from research/11", () => {
  it("accepts Lovable's managed unique-insert on the session id with a 23505 check, reached through a helper", async () => {
    expect(await pay003("pay-003/lovable-managed")).toEqual([]);
  });

  it("accepts an idempotent upsert on a Stripe object id for subscription state, even with a credit allowance column", async () => {
    expect(await pay003("pay-003/object-id-upsert")).toEqual([]);
  });
});
