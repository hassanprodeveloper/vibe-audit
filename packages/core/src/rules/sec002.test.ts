import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const sec002 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "SEC-002");

describe("SEC-002: secret reaches the client bundle", () => {
  it("flags hardcoded literals in client modules, public-prefixed secrets and secrets passed as RSC props", async () => {
    const findings = await sec002("sec-002/vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual([
      ".env.local:1",
      "app/dashboard/page.tsx:6",
      "components/Admin.tsx:4",
      "components/PayButton.tsx:3",
      "src/lib/llm.ts:1",
    ]);
    expect(findings.every((f) => f.severity === "critical")).toBe(true);
    expect(findings.find((f) => f.file === "app/dashboard/page.tsx")?.message).toContain("STRIPE_SECRET_KEY");
    expect(findings.find((f) => f.file === "components/PayButton.tsx")?.message).toContain("sk_l...XX");
  });

  it("never prints secret values", async () => {
    expect(JSON.stringify(await sec002("sec-002/vulnerable"))).not.toMatch(/XXXXXXXX|not-a-real-key/);
  });

  it("does not fire on non-public env vars in client code, public keys, client.server.ts or server components", async () => {
    expect(await sec002("sec-002/must-not-fire")).toEqual([]);
  });
});
