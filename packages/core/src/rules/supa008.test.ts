import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

describe("SUPA-008: credit RPC callable by anyone", () => {
  it("flags a SECURITY DEFINER function that changes credits when nothing revokes EXECUTE", async () => {
    const findings = await scanFor(fixture("supa-008/vulnerable"), "SUPA-008");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: "SUPA-008",
      severity: "critical",
      file: "supabase/migrations/20250101000000_credits.sql",
      line: 6,
    });
  });

  it("proposes a REVOKE statement that matches the function signature", async () => {
    const [finding] = await scanFor(fixture("supa-008/vulnerable"), "SUPA-008");

    expect(finding?.fix).toEqual({
      type: "sql",
      code: "revoke execute on function public.add_credits(uuid, integer) from public, anon, authenticated;",
    });
  });

  it("does not flag the function once EXECUTE is revoked from public, anon and authenticated", async () => {
    expect(await scanFor(fixture("supa-008/safe"), "SUPA-008")).toEqual([]);
  });

  describe("final-state replay", () => {
    it("does not flag a function revoked in a later migration", async () => {
      expect(await scanFor(fixture("supa-008-replay/safe-revoked-later"), "SUPA-008")).toEqual([]);
    });

    it("flags a function re-created with CREATE OR REPLACE after the REVOKE, at the re-creation", async () => {
      const findings = await scanFor(fixture("supa-008-replay/replace-after-revoke"), "SUPA-008");

      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({
        file: "supabase/migrations/20250103000000_refactor.sql",
        line: 6,
        confidence: "medium",
      });
      expect(findings[0]?.message).toContain("re-created");
    });

    it("does not flag a function that a later migration drops", async () => {
      expect(await scanFor(fixture("supa-008-replay/drop-after-create"), "SUPA-008")).toEqual([]);
    });

    it("flags a function whose EXECUTE is granted again to authenticated after the REVOKE", async () => {
      const findings = await scanFor(fixture("supa-008-replay/regrant-after-revoke"), "SUPA-008");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.fix?.code).toBe("revoke execute on function public.add_credits(uuid, integer) from public, anon, authenticated;");
    });
  });

  describe("grants, overloads and in-body checks", () => {
    const run = (name: string) => scanFor(fixture(`supa-008-grants/${name}`), "SUPA-008");

    it("keys functions by argument types, so revoking one overload leaves the other flagged", async () => {
      const findings = await run("overload-one-revoked");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.fix?.code).toContain("add_credits(uuid, bigint)");
    });

    it.each(["revoke-public-only", "revoke-roles-only"])(
      "still flags %s, because Supabase default privileges and PUBLIC both grant EXECUTE",
      async (name) => {
        const findings = await run(name);

        expect(findings).toHaveLength(1);
        expect(findings[0]?.message).toMatch(/default privileges/i);
        expect(findings[0]?.fix?.code).toContain("from public, anon, authenticated");
      },
    );

    it.each([
      "safe-service-role-only",
      "safe-default-privileges-revoked",
      "safe-owner-check",
      "safe-admin-check",
    ])("does not flag %s", async (name) => {
      expect(await run(name)).toEqual([]);
    });

    it("flags a function whose only check is that the caller is logged in, with medium confidence", async () => {
      const findings = await run("weak-auth-check");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.confidence).toBe("medium");
      expect(findings[0]?.message).toContain("auth.uid()");
    });
  });

  describe("anonymous ownership changes", () => {
    const run = (name: string) => scanFor(fixture(`supa-008-anon-ownership/${name}`), "SUPA-008");

    it("flags a SECURITY DEFINER function anon can call that reassigns ownership", async () => {
      const findings = await run("vulnerable");

      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ severity: "high", line: 3 });
      expect(findings[0]?.message).toContain("anon");
      expect(findings[0]?.message).toContain("owner_id");
    });

    it.each(["safe-owner-check", "safe-anon-revoked"])("does not flag %s", async (name) => {
      expect(await run(name)).toEqual([]);
    });
  });
});
