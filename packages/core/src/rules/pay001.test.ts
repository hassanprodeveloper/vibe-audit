import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay001 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "PAY-001");

describe("PAY-001: webhook acts on events without verifying the signature", () => {
  it("flags header-presence-only webhooks in Next routes, Deno Edge Functions and TanStack server routes", async () => {
    const findings = await pay001("pay-001/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/stripe/webhook/route.ts",
      "src/routes/api/stripe-webhook.ts",
      "supabase/functions/stripe-webhook/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "critical" && f.confidence === "high")).toBe(true);
  });

  it("accepts constructEvent, constructEventAsync and hand-rolled HMAC with a timing-safe compare", async () => {
    expect(await pay001("pay-001/safe")).toEqual([]);
  });

  it("suggests constructEventAsync for Edge Functions and constructEvent for Node handlers", async () => {
    const findings = await pay001("pay-001/vulnerable");

    expect(findings.find((f) => f.file.startsWith("supabase"))?.fix?.code).toContain("constructEventAsync");
    expect(findings.find((f) => f.file.startsWith("app"))?.fix?.code).toContain("constructEvent(");
    expect(findings.every((f) => f.fix?.type === "ts")).toBe(true);
  });

  it("lowers confidence instead of dropping the finding when the verification helper cannot be resolved", async () => {
    const findings = await pay001("pay-001/unresolved");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe("low");
  });
});

describe("PAY-001: fail-open verification and dynamic one-hop helpers (research/11)", () => {
  it("treats `if (secret) { verify }` and an empty-string secret fallback as unverified", async () => {
    const findings = await pay001("pay-001/fail-open");

    expect(findings.map((f) => f.file)).toEqual(["src/routes/api/public/stripe-webhook.ts", "supabase/functions/stripe-webhook/index.ts"]);
    expect(findings.every((f) => f.severity === "critical" && f.confidence === "high")).toBe(true);
    expect(findings[0]?.message).toMatch(/unset|not set|fail-open/i);
  });

  it("recognises a hand-rolled HMAC reached through await import() and a fail-closed secret guard", async () => {
    expect(await pay001("pay-001/dynamic-import")).toEqual([]);
  });
});
