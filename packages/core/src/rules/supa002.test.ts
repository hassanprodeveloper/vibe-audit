import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

const run = (name: string) => scanFor(fixture(`supa-002/${name}`), "SUPA-002");

describe("SUPA-002: permissive policies", () => {
  it("flags a policy named for the service role that applies to everyone", async () => {
    const findings = await run("vulnerable-service-named");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      severity: "critical",
      confidence: "high",
      file: "supabase/migrations/20250101000000_sessions.sql",
      line: 9,
    });
    expect(findings[0]?.message).toContain("Service role can manage sessions");
    expect(findings[0]?.fix?.code).toContain("to service_role");
  });

  it("flags anon writes and USING (true) updates", async () => {
    const findings = await run("vulnerable-anon-write");

    expect(findings.map((f) => f.line)).toEqual([4, 5]);
    expect(findings.every((f) => f.severity === "critical" || f.severity === "high")).toBe(true);
  });

  it("flags a policy named service role that checks neither the role nor TO service_role", async () => {
    expect(await run("vulnerable-named-no-role-check")).toHaveLength(1);
  });

  it("reports a policy re-emitted in several migrations once, at its final definition", async () => {
    const findings = await run("replay-reemitted");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.file).toBe("supabase/migrations/20250103000000_again.sql");
  });

  it("gives intentionally public form tables low severity and confidence", async () => {
    const [finding] = await run("low-intentional-form-name");

    expect(finding).toMatchObject({ severity: "low", confidence: "low" });
  });

  it.each([
    "safe-replay-dropped",
    "safe-replay-recreated-scoped",
    "safe-service-role-scoped",
    "safe-owner-scoped",
    "safe-deny-all",
    "safe-documented-public-form",
  ])("does not flag %s", async (name) => {
    expect(await run(name)).toEqual([]);
  });
});
