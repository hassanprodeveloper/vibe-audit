import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

const run = (name: string) => scanFor(fixture(`supa-001/${name}`), "SUPA-001");

describe("SUPA-001: table reachable by anon/authenticated without RLS", () => {
  it("flags a public table with RLS never enabled and default grants", async () => {
    const findings = await run("vulnerable");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      severity: "critical",
      confidence: "high",
      file: "supabase/migrations/20250101000000_usage.sql",
      line: 1,
    });
    expect(findings[0]?.fix?.code).toContain("alter table public.guest_usage enable row level security;");
  });

  it("still flags a table whose comment says it is service-role only", async () => {
    const findings = await run("vulnerable-service-only-comment");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.message).toContain("service-role only");
    expect(findings[0]?.fix?.code).toContain("revoke all on public.stripe_events from anon, authenticated;");
  });

  it("is high confidence when a migration explicitly grants the table to anon", async () => {
    const [finding] = await run("vulnerable-explicit-grant");

    expect(finding).toMatchObject({ severity: "critical", confidence: "high" });
  });

  it("lowers confidence for tables created after the 2026-10-30 default-grant change", async () => {
    const [finding] = await run("vulnerable-after-default-grant-change");

    expect(finding).toMatchObject({ severity: "critical", confidence: "medium" });
    expect(finding?.message).toContain("2026-10-30");
  });

  it("reports High with medium confidence when only some privileges were revoked", async () => {
    const [finding] = await run("partly-revoked");

    expect(finding).toMatchObject({ severity: "high", confidence: "medium" });
  });

  it.each([
    "safe-rls-enabled",
    "safe-rls-enabled-later",
    "safe-deny-all",
    "safe-revoked",
    "safe-default-privileges-revoked",
    "safe-private-schema",
    "safe-dropped-table",
    "safe-public-by-design-read-only",
  ])("does not flag %s", async (name) => {
    expect(await run(name)).toEqual([]);
  });
});
