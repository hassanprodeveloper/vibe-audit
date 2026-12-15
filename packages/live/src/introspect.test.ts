import { describe, expect, it } from "vitest";
import { liveFindings } from "./findings.js";
import { introspect } from "./introspect.js";
import { testDb } from "./test-db.js";

const privileged = { allowPrivilegedRole: true };

describe("introspect: tables", () => {
  it("reads tables, columns, RLS and grants into the same Schema model rules already use", async () => {
    const db = await testDb(`
      create table public.notes (id uuid primary key, user_id uuid, body text);
      create table public.locked (id uuid primary key);
      alter table public.locked enable row level security;
    `);
    const schema = await introspect(db, privileged);
    const notes = schema.tables.find((t) => t.name === "notes")!;
    expect(notes.columns).toEqual(["id", "user_id", "body"]);
    expect(notes.rlsEnabled).toBe(false);
    expect([...notes.acl.anon].sort()).toEqual(["delete", "insert", "select", "update"]);
    expect(schema.tables.find((t) => t.name === "locked")!.rlsEnabled).toBe(true);
    expect(schema.exposedSchemas).toEqual(["public"]);

    const findings = liveFindings(schema);
    expect(findings.map((f) => [f.ruleId, f.source])).toEqual([["SUPA-001", "live"]]);
    expect(findings[0]!.message).toContain("public.notes");
  });
});

describe("introspect: policies", () => {
  it("derives policy facts from the deployed expressions, so SUPA-002 and SUPA-003 fire live", async () => {
    const db = await testDb(`
      create table public.profiles (id uuid primary key, user_id uuid, credits int);
      alter table public.profiles enable row level security;
      create policy "anyone reads" on public.profiles for select to anon using (true);
      create policy "writer" on public.profiles for update to authenticated using (true) with check (true);
    `);
    const schema = await introspect(db, privileged);
    const anyone = schema.policies.find((p) => p.name === "anyone reads")!;
    expect(anyone).toMatchObject({ table: "public.profiles", command: "select", permissive: true, roles: ["anon"], usingTrue: true });
    expect(schema.policies.find((p) => p.name === "writer")).toMatchObject({ command: "update", withCheckTrue: true });
    expect(liveFindings(schema).map((f) => f.ruleId)).toContain("SUPA-002");
  });

  it("recognises auth.uid() ownership and login-only checks the way the migration parser does", async () => {
    const db = await testDb(`
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      create table public.docs (id uuid primary key, user_id uuid);
      alter table public.docs enable row level security;
      create policy "own docs" on public.docs for select to authenticated using (user_id = (select auth.uid()));
      create policy "any user" on public.docs for update to authenticated using (auth.uid() is not null);
    `);
    const schema = await introspect(db, privileged);
    expect(schema.policies.find((p) => p.name === "own docs")).toMatchObject({ usingScopedToUser: true, usingOwnerColumn: "user_id" });
    expect(schema.policies.find((p) => p.name === "any user")).toMatchObject({ usingAuthenticatedOnly: true });
    expect(liveFindings(schema).map((f) => f.ruleId)).toContain("SUPA-003");
  });
});

describe("introspect: functions", () => {
  const fn = (name: string, extra = "") => `
    create function public.${name}(uid uuid, amount integer) returns void language plpgsql security definer ${extra} as $$
    begin update public.profiles set credits = credits + amount where id = uid; end $$;`;

  it("reads SECURITY DEFINER, search_path pinning and the real EXECUTE ACL, so SUPA-008 and SUPA-005 fire live", async () => {
    const db = await testDb(`
      create table public.profiles (id uuid primary key, credits int);
      alter table public.profiles enable row level security;
      ${fn("add_credits")}
      ${fn("add_credits_locked", "set search_path = ''")}
      revoke execute on function public.add_credits_locked(uuid, integer) from public, anon, authenticated;
    `);
    const schema = await introspect(db, privileged);
    const open = schema.functions.find((f) => f.name === "add_credits")!;
    expect(open).toMatchObject({ schema: "public", argTypes: ["uuid", "integer"], argNames: ["uid", "amount"], securityDefiner: true, searchPathPinned: false });
    expect([...open.acl.anon]).toEqual(["execute"]);
    const locked = schema.functions.find((f) => f.name === "add_credits_locked")!;
    expect(locked.searchPathPinned).toBe(true);
    expect(locked.acl.anon.size + locked.acl.authenticated.size + locked.acl.public.size).toBe(0);

    const findings = liveFindings(schema).map((f) => [f.ruleId, f.message.includes("add_credits_locked")]);
    expect(findings).toContainEqual(["SUPA-008", false]);
    expect(findings).toContainEqual(["SUPA-005", false]);
    expect(findings.filter(([, locked]) => locked)).toEqual([]);
  });
});
