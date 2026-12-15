import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

const run = (name: string) => scanFor(fixture(`supa-003/${name}`), "SUPA-003");

describe("SUPA-003: owner-column table scoped only to 'authenticated'", () => {
  it.each(["vulnerable-uid-not-null", "vulnerable-auth-role", "vulnerable-select-true"])("flags %s", async (name) => {
    const findings = await run(name);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "high", confidence: "high" });
    expect(findings[0]?.message).toContain("any signed-in user");
    expect(findings[0]?.fix?.code).toMatch(/auth\.uid\(\) = (user_id|owner_id)/);
  });

  it("lowers confidence for a SELECT policy on a profiles-like table", async () => {
    const [finding] = await run("medium-profiles");

    expect(finding).toMatchObject({ severity: "high", confidence: "medium" });
  });

  it.each(["safe-owner-scoped", "safe-no-owner-column", "safe-documented-shared", "safe-service-role"])(
    "does not flag %s",
    async (name) => {
      expect(await run(name)).toEqual([]);
    },
  );
});
