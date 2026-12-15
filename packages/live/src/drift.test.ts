import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSchema } from "@hassanprodeveloper/core";
import { describe, expect, it } from "vitest";
import { detectDrift } from "./drift.js";
import { introspect } from "./introspect.js";
import { testDb } from "./test-db.js";

/** Migrations on disk (the repo) versus SQL applied to a database (what is deployed). */
async function drift(migrations: string, deployed: string) {
  const root = await mkdtemp(join(tmpdir(), "drift-"));
  await mkdir(join(root, "supabase", "migrations"), { recursive: true });
  await writeFile(join(root, "supabase", "migrations", "20260101000000_init.sql"), migrations);
  const db = await testDb(deployed);
  return detectDrift(await buildSchema(root), await introspect(db, { allowPrivilegedRole: true }));
}

const BASE = `
  create table public.notes (id uuid primary key, user_id uuid, body text);
  alter table public.notes enable row level security;
`;

describe("detectDrift", () => {
  it("reports nothing when migrations and the live database agree", async () => {
    const same = `${BASE} create policy own on public.notes for select to authenticated using (user_id = (select auth.uid()));`;
    const withAuth = `create schema if not exists auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`;
    expect(await drift(same, `${withAuth} ${same}`)).toEqual([]);
  });

  it("DRIFT-001: a policy live that is not in migrations, with a fix to drop it", async () => {
    const findings = await drift(BASE, `${BASE} create policy "dashboard hack" on public.notes for select to anon using (true);`);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: "DRIFT-001", source: "live", severity: "high" });
    expect(findings[0]!.message).toContain("dashboard hack");
    expect(findings[0]!.fix!.code).toBe(`drop policy "dashboard hack" on public.notes;`);
  });

  it("DRIFT-001: a policy in migrations that is missing live, pointing at the migration line", async () => {
    const findings = await drift(`${BASE} create policy own on public.notes for select to authenticated using (true);`, BASE);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: "DRIFT-001", file: "supabase/migrations/20260101000000_init.sql" });
    expect(findings[0]!.message).toContain("missing from the live database");
  });

  it("DRIFT-002: RLS enabled in migrations but disabled live is critical", async () => {
    const findings = await drift(BASE, `create table public.notes (id uuid primary key, user_id uuid, body text);`);
    expect(findings.map((f) => [f.ruleId, f.severity])).toEqual([["DRIFT-002", "critical"]]);
    expect(findings[0]!.fix!.code).toBe("alter table public.notes enable row level security;");
  });

  it("DRIFT-003: a function whose EXECUTE ACL differs", async () => {
    const fn = `create function public.grant_credits(uid uuid) returns void language sql security definer set search_path = '' as $$ select 1 $$;`;
    const revoke = `revoke execute on function public.grant_credits(uuid) from public, anon, authenticated;`;
    const findings = await drift(`${fn} ${revoke}`, fn);
    expect(findings.map((f) => [f.ruleId, f.severity])).toEqual([["DRIFT-003", "critical"]]);
    expect(findings[0]!.fix!.code).toBe("revoke execute on function public.grant_credits(uuid) from public, anon, authenticated;");
    expect(await drift(`${fn} ${revoke}`, `${fn} ${revoke}`)).toEqual([]);
  });

  it("DRIFT-004: table and function live but absent from migrations", async () => {
    const findings = await drift(BASE, `${BASE}
      create table public.hand_made (id int);
      create function public.hand_fn() returns int language sql as $$ select 1 $$;`);
    expect(findings.map((f) => [f.ruleId, f.severity])).toEqual([["DRIFT-004", "medium"], ["DRIFT-004", "medium"]]);
    expect(findings.map((f) => f.message).join("\n")).toMatch(/public\.hand_made[\s\S]*public\.hand_fn/);
  });

  it("stays quiet about drift when there are no migrations to compare with", async () => {
    const root = await mkdtemp(join(tmpdir(), "drift-"));
    const db = await testDb(BASE);
    expect(detectDrift(await buildSchema(root), await introspect(db, { allowPrivilegedRole: true }))).toEqual([]);
  });
});
