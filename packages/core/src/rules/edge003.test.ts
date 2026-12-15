import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const edge003 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "EDGE-003");

describe("EDGE-003: service-role handler that never authenticates the caller", () => {
  it("flags Edge Functions, Next routes and TanStack server functions that use a service-role client without auth", async () => {
    const findings = await edge003("edge-003/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/admin/credits/route.ts",
      "src/server/reports.server.ts",
      "supabase/functions/delete-account/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "high" && f.confidence === "high" && f.fix?.type === "ts")).toBe(true);
  });

  it("accepts getUser/getClaims, auth in a resolved helper, verified webhooks and non-service-role clients", async () => {
    expect(await edge003("edge-003/safe")).toEqual([]);
  });

  it("does not fire on a public newsletter function or a custom auth helper", async () => {
    expect(await edge003("edge-001/public-newsletter")).toEqual([]);
    expect(await edge003("edge-001/custom-helper")).toEqual([]);
  });

  it("downgrades to low confidence when an auth-looking helper cannot be resolved", async () => {
    const findings = await edge003("edge-003/unresolved");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe("low");
  });
});
