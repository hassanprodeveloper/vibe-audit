import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const sec001 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "SEC-001");

describe("SEC-001: Stripe or Supabase secret in source", () => {
  it("flags sk_live_, rk_live_, sk_org_live_, sb_secret_, whsec_ and service_role JWTs in code and config", async () => {
    const findings = await sec001("sec-001/vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual([
      "config/app.json:1",
      "src/lib/restricted.ts:1",
      "src/lib/restricted.ts:2",
      "src/lib/stripe.ts:3",
      "src/server/hook.ts:1",
      "src/server/supabase-admin.ts:3",
      "src/server/supabase-admin.ts:4",
    ]);
    expect(findings.every((f) => f.severity === "critical" && f.confidence === "high")).toBe(true);
  });

  it("redacts every secret to its first 4 and last 2 characters", async () => {
    const findings = await sec001("sec-001/vulnerable");

    expect(JSON.stringify(findings)).not.toMatch(/XXXXXXXX|FAKESIGNATURE/);
    expect(findings.find((f) => f.file === "src/lib/stripe.ts")?.message).toContain("sk_l...XX");
    expect(findings.find((f) => f.line === 4)?.message).toContain("eyJh...RE");
  });

  it("does not fire on anon JWTs, publishable keys, test keys, placeholders, env reads or git-ignored env files", async () => {
    expect(await sec001("sec-001/must-not-fire")).toEqual([]);
  });
});

describe("SEC-001: gitleaks report ingestion", () => {
  const ingest = async (report: string) =>
    (await scan(fixture("sec-001/gitleaks-project"), { gitleaksReport: fixture(`sec-001/gitleaks-reports/${report}`) })).filter((f) => f.ruleId === "SEC-001");

  it("maps gitleaks JSON results for Stripe, Supabase and generic secrets into redacted findings", async () => {
    const findings = await ingest("report.json");

    expect(findings.map((f) => `${f.file}:${f.line}:${f.confidence}`)).toEqual([
      "config/settings.ts:3:medium",
      "src/billing.ts:12:high",
      "supabase/migrations/20250101_cron.sql:7:high",
    ]);
    expect(findings.every((f) => f.severity === "critical")).toBe(true);
    const stripe = findings.find((f) => f.file === "src/billing.ts");
    expect(stripe?.message).toContain("sk_l...XX");
    expect(stripe?.message).toContain("commit 01234567");
    expect(JSON.stringify(findings)).not.toMatch(/XXXXXXXX|k9Xq2mZ7/);
  });

  it("maps gitleaks SARIF results and skips unrelated rules", async () => {
    const findings = await ingest("report.sarif.json");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual(["src/billing.ts:12"]);
    expect(findings[0]?.message).toContain("sk_l...XX");
  });

  it("rejects a report that is not gitleaks JSON or SARIF", async () => {
    await expect(scan(fixture("sec-001/gitleaks-project"), { gitleaksReport: fixture("sec-001/gitleaks-project/package.json") })).rejects.toThrow(/gitleaks/);
  });
});
