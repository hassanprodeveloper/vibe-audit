import { describe, expect, it } from "vitest";
import { runSplinter } from "./splinter.js";
import { testDb } from "./test-db.js";

describe("runSplinter (vendored supabase/splinter lints, PostgreSQL License)", () => {
  it("runs the vendored lints read-only and returns their rows", async () => {
    const db = await testDb(`
      create table public.open_table (id int);
      create table public.rls_always_true (id int);
      alter table public.rls_always_true enable row level security;
      create policy p on public.rls_always_true for update to authenticated using (true) with check (true);
      create view public.definer_view as select id from public.open_table;
      create function public.mutable_path() returns int language sql security definer as $$ select 1 $$;
    `);
    const lints = await runSplinter(db, { allowPrivilegedRole: true });
    const names = lints.map((l) => `${l.name}:${(l.metadata as { name?: string }).name}`);
    expect(names).toContain("rls_disabled_in_public:open_table");
    expect(names).toContain("function_search_path_mutable:mutable_path");
    expect(names).toContain("security_definer_view:definer_view");
    expect(names).toContain("rls_policy_always_true:rls_always_true");
    expect(names).toContain("anon_security_definer_function_executable:mutable_path");
    expect(lints.every((l) => l.detail.length > 0)).toBe(true);
  });

  it("does not create any object (the vendored `create view lint.*` headers are stripped)", async () => {
    const db = await testDb("create table public.t (id int);");
    await runSplinter(db, { allowPrivilegedRole: true });
    expect((await db.query("select 1 from pg_namespace where nspname = 'lint'")).rows).toEqual([]);
  });
});
