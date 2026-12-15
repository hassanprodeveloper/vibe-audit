import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const sec006 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "SEC-006");

describe("SEC-006: service-role secret in SQL migrations or backup env files", () => {
  it("flags a service_role JWT in a pg_cron/pg_net job, a webhook secret in SQL, and backup env files", async () => {
    const findings = await sec006("sec-006/vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual([
      ".env.backup:1",
      ".env.old:1",
      ".env.production.bak:1",
      "supabase/migrations/20250101000000_cron.sql:12",
      "supabase/migrations/20250102000000_webhook_secret.sql:2",
    ]);
    expect(findings.every((f) => f.severity === "critical")).toBe(true);
    expect(findings.find((f) => f.file.endsWith("cron.sql"))?.message).toContain("pg_cron");
  });

  it("never prints secret values", async () => {
    expect(JSON.stringify(await sec006("sec-006/vulnerable"))).not.toMatch(/XXXXXXXX|FAKESIGNATURE/);
  });

  it("does not fire on the anon key, vault-read secrets or a public-only backup env file", async () => {
    expect(await sec006("sec-006/must-not-fire")).toEqual([]);
  });
});
