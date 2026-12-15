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

describe("introspect: views, triggers, column privileges, default privileges", () => {
  it("reads security_invoker views and the tables they read, so SUPA-005 fires live", async () => {
    const db = await testDb(`
      create table public.accounts (id uuid primary key, plan text);
      alter table public.accounts enable row level security;
      create view public.plans as select id, plan from public.accounts;
      create view public.plans_safe with (security_invoker = true) as select id, plan from public.accounts;
    `);
    const schema = await introspect(db, privileged);
    expect(schema.views.map((v) => [v.name, v.securityInvoker, v.referencedTables])).toEqual([
      ["plans", false, ["public.accounts"]],
      ["plans_safe", true, ["public.accounts"]],
    ]);
    expect(liveFindings(schema).filter((f) => f.ruleId === "SUPA-005").map((f) => f.message)).toEqual([expect.stringContaining("public.plans ")]);
  });

  it("reads BEFORE triggers, revoked column updates and default privileges, so SUPA-009 respects deployed guards", async () => {
    const db = await testDb(`
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      create table public.profiles (id uuid primary key, user_id uuid, credits int, bio text);
      alter table public.profiles enable row level security;
      create policy own on public.profiles for update to authenticated using (user_id = auth.uid());
      create table public.guarded (id uuid primary key, user_id uuid, credits int, bio text);
      alter table public.guarded enable row level security;
      create policy own on public.guarded for update to authenticated using (user_id = auth.uid());
      revoke update on public.guarded from authenticated;
      grant update (bio) on public.guarded to authenticated;
      create function public.lock_credits() returns trigger language plpgsql as $$ begin new.credits := old.credits; return new; end $$;
      create trigger lock before update on public.profiles for each row execute function public.lock_credits();
    `);
    const schema = await introspect(db, privileged);
    expect(schema.triggers).toEqual([{ name: "lock", table: "public.profiles", before: true, events: ["update"], function: "public.lock_credits" }]);
    expect(schema.revokedColumnUpdates).toContainEqual({ table: "public.guarded", role: "authenticated", columns: ["id", "user_id", "credits"] });
    expect(schema.defaultAcl.some((d) => d.kind === "table" && d.roles.includes("anon") && d.schemas.includes("public"))).toBe(true);
    expect(liveFindings(schema).filter((f) => f.ruleId === "SUPA-009")).toEqual([]);
  });
});

describe("introspect: exposed schemas", () => {
  it("reads the schemas PostgREST exposes from the authenticator role's pgrst.db_schemas setting", async () => {
    const db = await testDb(`
      create role authenticator nologin;
      alter role authenticator set pgrst.db_schemas = 'public, api';
      create schema api;
      grant usage on schema api to anon;
      create table api.items (id int);
      grant select on api.items to anon;
    `);
    const schema = await introspect(db, privileged);
    expect(schema.exposedSchemas).toEqual(["public", "api"]);
    expect(liveFindings(schema).map((f) => f.message)).toEqual([expect.stringContaining("api.items")]);
  });
});

const READ_ONLY_ROLE = `
  create role vibe_ro login;
  grant usage on schema public to vibe_ro;
  create table public.t (id int);
  grant select on public.t to vibe_ro;
  set role vibe_ro;`;

describe("introspect: safety", () => {
  it("refuses a superuser unless --allow-privileged-role is given", async () => {
    const db = await testDb("create table public.t (id int);");
    await expect(introspect(db)).rejects.toThrow(/superuser.*--allow-privileged-role/s);
    await expect(introspect(db, privileged)).resolves.toBeDefined();
  });

  it("accepts a role with read-only privileges", async () => {
    const db = await testDb(READ_ONLY_ROLE);
    const schema = await introspect(db);
    expect(schema.tables.map((t) => t.name)).toEqual(["t"]);
  });

  it.each([
    ["bypassrls", "alter role vibe_ro bypassrls;"],
    ["write privileges", "grant insert on public.t to vibe_ro;"],
    ["service_role membership", "grant service_role to vibe_ro;"],
    ["createrole", "alter role vibe_ro createrole;"],
  ])("refuses a role with %s", async (label, grant) => {
    const db = await testDb(`${READ_ONLY_ROLE.replace("set role vibe_ro;", "")} ${grant} set role vibe_ro;`);
    await expect(introspect(db)).rejects.toThrow(/--allow-privileged-role/);
    await expect(introspect(db, privileged)).resolves.toBeDefined();
    void label;
  });

  it("runs only inside BEGIN READ ONLY with a statement timeout, and always ends the transaction", async () => {
    const db = await testDb(READ_ONLY_ROLE);
    const seen: string[] = [];
    const spy = { query: async (sql: string, params?: unknown[]) => (seen.push(sql.trim().replace(/\s+/g, " ")), db.query(sql, params)) } as never;
    await introspect(spy, { statementTimeoutMs: 1234 });
    expect(seen.slice(0, 2)).toEqual(["BEGIN READ ONLY", "SET LOCAL statement_timeout = 1234"]);
    expect(seen.at(-1)).toBe("COMMIT");
    expect(seen.filter((s) => /^(insert|update|delete|create|alter|drop|grant|revoke)\b/i.test(s))).toEqual([]);

    seen.length = 0;
    const broken = { query: async (sql: string, params?: unknown[]) => (seen.push(sql.trim()), /pg_policy/.test(sql) ? Promise.reject(new Error("boom")) : db.query(sql, params)) } as never;
    await expect(introspect(broken)).rejects.toThrow("boom");
    expect(seen.at(-1)).toBe("ROLLBACK");
    expect((await db.query<{ transaction_read_only: string }>("show transaction_read_only")).rows[0]!.transaction_read_only).toBe("off");
  });
});
