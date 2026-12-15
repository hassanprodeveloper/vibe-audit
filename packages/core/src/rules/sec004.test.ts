import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const sec004 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "SEC-004");

describe("SEC-004: .env committed with secrets", () => {
  it("flags committed env files that hold a service_role key or a secret key", async () => {
    const findings = await sec004("sec-004/vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}:${f.confidence}`)).toEqual([".env:3:high", ".env.production:2:medium"]);
    expect(findings.every((f) => f.severity === "high")).toBe(true);
    expect(findings[0]?.message).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(findings[0]?.message).toContain("STRIPE_SECRET_KEY");
  });

  it("never prints secret values", async () => {
    expect(JSON.stringify(await sec004("sec-004/vulnerable"))).not.toMatch(/XXXXXXXX|FAKESIGNATURE|fake-openai/);
  });

  it("does not fire on a public-only .env (Lovable commits it by design), examples or git-ignored files", async () => {
    expect(await sec004("sec-004/must-not-fire")).toEqual([]);
  });
});
