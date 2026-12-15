import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { run } from "./run.js";

const fixture = (name: string): string => fileURLToPath(new URL(`../../../fixtures/${name}`, import.meta.url));

async function cli(argv: string[], liveDb?: PGlite, env: Record<string, string> = {}) {
  let stdout = "";
  let stderr = "";
  const code = await run(argv, { stdout: (s) => (stdout += s), stderr: (s) => (stderr += s), cwd: process.cwd(), env, ...(liveDb ? { liveDb } : {}) });
  return { code, stdout, stderr };
}

const openDb = async (sql = "") => {
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; ${sql}`);
  return db;
};

const URL_WITH_PASSWORD = "postgres://auditor:sup3rs3cret@127.0.0.1:1/postgres";

describe("scan --db-url", () => {
  it("adds live findings tagged source live, from the flag or VIBE_SENTINEL_DB_URL", async () => {
    const sql = "create table public.orders (id int); grant all on public.orders to anon;";
    const flag = await cli(["scan", fixture("supa-008/safe"), "--db-url", URL_WITH_PASSWORD, "--allow-privileged-role", "--format", "json"], await openDb(sql));
    const report = JSON.parse(flag.stdout) as { findings: { ruleId: string; source?: string }[] };
    expect(report.findings.filter((f) => f.source === "live").map((f) => f.ruleId)).toContain("SUPA-001");
    expect(flag.code).toBe(1);

    const env = await cli(["scan", fixture("supa-008/safe"), "--allow-privileged-role"], await openDb(sql), { VIBE_SENTINEL_DB_URL: URL_WITH_PASSWORD });
    expect(env.stdout).toMatch(/SUPA-001/);
  });

  it("refuses a privileged role without --allow-privileged-role and exits 2 without printing the URL", async () => {
    const r = await cli(["scan", fixture("supa-008/safe"), "--db-url", URL_WITH_PASSWORD], await openDb());
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/--allow-privileged-role/);
    expect(r.stderr + r.stdout).not.toContain("sup3rs3cret");
  });

  it("never prints the password when the connection fails", async () => {
    const r = await cli(["scan", fixture("supa-008/safe"), "--db-url", URL_WITH_PASSWORD]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/could not connect/);
    expect(r.stderr + r.stdout).not.toContain("sup3rs3cret");
  });

  it("does not touch the network or a database without the flag", async () => {
    const r = await cli(["scan", fixture("supa-008/safe")], undefined, { VIBE_SENTINEL_DB_URL: "" });
    expect(r.code).toBe(0);
  });
});
