import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

const run = (name: string) => scanFor(fixture(`supa-012/${name}`), "SUPA-012");

describe("SUPA-012: public SELECT on tables with PII or money columns", () => {
  it("flags USING (true) on a table that stores email and phone", async () => {
    const findings = await run("vulnerable-profiles");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "high", confidence: "high", line: 9 });
    expect(findings[0]?.message).toContain("email");
    expect(findings[0]?.message).toContain("phone");
    expect(findings[0]?.fix?.code).toContain("auth.uid() = id");
  });

  it("flags a TO anon policy on a table that stores a balance", async () => {
    const [finding] = await run("vulnerable-wallets");

    expect(finding?.message).toContain("balance");
  });

  it.each(["safe-no-sensitive-columns", "safe-price-only", "safe-documented-public", "safe-owner-scoped"])(
    "does not flag %s",
    async (name) => {
      expect(await run(name)).toEqual([]);
    },
  );
});
