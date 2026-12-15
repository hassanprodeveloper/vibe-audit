import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const edge001 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "EDGE-001");

describe("EDGE-001: verify_jwt = false doing privileged work with no in-code check", () => {
  it("flags a service-role function that disables JWT verification and never authenticates the caller", async () => {
    const findings = await edge001("edge-001/vulnerable");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "high", confidence: "high", file: "supabase/functions/populate-gallery/index.ts" });
  });

  it("states that the anon key is itself a valid JWT", async () => {
    const [finding] = await edge001("edge-001/vulnerable");

    expect(finding?.message).toMatch(/anon key is itself a valid JWT/i);
    expect(finding?.fix?.type).toBe("ts");
    expect(finding?.fix?.code).toContain("auth.getUser");
  });

  it("does not fire when the code authenticates, verifies a Stripe signature, checks a shared secret, or the config block is absent", async () => {
    expect(await edge001("edge-001/safe")).toEqual([]);
  });

  it("does not fire on a public-by-design newsletter function", async () => {
    expect(await edge001("edge-001/public-newsletter")).toEqual([]);
  });

  it("counts a custom auth helper (resolved one hop) as authentication", async () => {
    expect(await edge001("edge-001/custom-helper")).toEqual([]);
  });

  it("downgrades to low confidence when the auth helper cannot be resolved", async () => {
    const findings = await edge001("edge-001/unresolved");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe("low");
  });

  it("does not treat a rate-limit RPC as privileged work", async () => {
    expect(await edge001("llm-001/public-limited")).toEqual([]);
  });
});
