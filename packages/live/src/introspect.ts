import { columnRefs, exprFacts, mentionsAuthUid, parseExpression, type Acl, type FunctionDef, type PolicyDef, type DefaultAclChange, type Schema, type TableDef, type TriggerDef, type ViewDef } from "@hassanprodeveloper/core";
import type { Queryable } from "./queryable.js";

export interface IntrospectOptions {
  /** Allow a superuser, BYPASSRLS or write-capable role. Off by default. */
  allowPrivilegedRole?: boolean;
  statementTimeoutMs?: number;
}

/** Schemas Supabase manages itself; their objects are never part of the user's migrations. */
const SYSTEM_SCHEMAS = [
  "pg_catalog", "information_schema", "pg_toast", "auth", "storage", "realtime", "vault", "extensions", "graphql", "graphql_public",
  "net", "pgsodium", "pgsodium_masks", "supabase_functions", "supabase_migrations", "cron", "pgbouncer", "_realtime", "pgmq", "pgtle",
];
const NOT_SYSTEM = `n.nspname <> all (array[${SYSTEM_SCHEMAS.map((s) => `'${s}'`).join(",")}]) and n.nspname not like 'pg\\_%'`;

const TABLE_PRIVILEGES = ["select", "insert", "update", "delete"];

interface AclRow { rel: string; role: string; privilege: string }

function toAcl(rows: AclRow[], kind: "table" | "function"): Acl {
  const acl: Acl = { public: new Set(), anon: new Set(), authenticated: new Set() };
  for (const r of rows) {
    const role = r.role === "" ? "public" : r.role;
    const privilege = r.privilege.toLowerCase();
    if (!(kind === "table" ? TABLE_PRIVILEGES : ["execute"]).includes(privilege)) continue;
    if (role === "public" || role === "anon" || role === "authenticated") acl[role].add(privilege);
  }
  return acl;
}

async function read(db: Queryable): Promise<Schema> {
  const tableRows = (
    await db.query<{ oid: number; schema: string; name: string; rls: boolean; comment: string | null; columns: string[] }>(`
      select c.oid::int as oid, n.nspname as schema, c.relname as name, c.relrowsecurity as rls, obj_description(c.oid, 'pg_class') as comment,
             array(select a.attname::text from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped order by a.attnum) as columns
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p') and ${NOT_SYSTEM}
      order by n.nspname, c.relname`)
  ).rows;
  const tableAcl = (
    await db.query<AclRow & { oid: number }>(`
      select c.oid::int as oid, '' as rel, coalesce(r.rolname, '') as role, x.privilege_type as privilege
      from pg_class c join pg_namespace n on n.oid = c.relnamespace,
           lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) x
           left join pg_roles r on r.oid = x.grantee
      where c.relkind in ('r', 'p') and ${NOT_SYSTEM}`)
  ).rows;

  const tables: TableDef[] = tableRows.map((t) => ({
    schema: t.schema,
    name: t.name,
    columns: t.columns,
    rlsEnabled: t.rls,
    acl: toAcl(tableAcl.filter((a) => a.oid === t.oid), "table"),
    explicitGrants: new Set(),
    comments: t.comment ?? "",
    file: `live:${t.schema}.${t.name}`,
    line: 1,
  }));

  const policyRows = (
    await db.query<{ table: string; name: string; cmd: string; permissive: boolean; roles: string[]; using: string | null; check: string | null; comment: string | null }>(`
      select n.nspname || '.' || c.relname as table, p.polname::text as name, p.polcmd::text as cmd, p.polpermissive as permissive,
             array(select case when o = 0 then 'public' else (select lower(rolname::text) from pg_roles where oid = o) end from unnest(p.polroles) o) as roles,
             pg_get_expr(p.polqual, p.polrelid) as using, pg_get_expr(p.polwithcheck, p.polrelid) as check,
             obj_description(p.oid, 'pg_policy') as comment
      from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
      where ${NOT_SYSTEM}
      order by 1, 2`)
  ).rows;
  const COMMANDS: Record<string, string> = { r: "select", a: "insert", w: "update", d: "delete", "*": "all" };
  const policies: PolicyDef[] = [];
  for (const p of policyRows) {
    const qual = await parseExpression(p.using);
    const withCheck = await parseExpression(p.check);
    const using = exprFacts(qual);
    const check = exprFacts(withCheck);
    policies.push({
      table: p.table,
      name: p.name,
      command: COMMANDS[p.cmd] ?? "all",
      permissive: p.permissive,
      roles: p.roles,
      usingScopedToUser: mentionsAuthUid(qual),
      withCheckScopedToUser: mentionsAuthUid(withCheck),
      withCheckColumns: columnRefs(withCheck),
      usingTrue: using.isTrue,
      withCheckTrue: check.isTrue,
      usingOwnerColumn: using.ownerColumn,
      usingAuthenticatedOnly: using.authenticatedOnly,
      withCheckAuthenticatedOnly: check.authenticatedOnly,
      mentionsServiceRole: using.mentionsServiceRole || check.mentionsServiceRole,
      comments: p.comment ?? "",
      file: `live:${p.table}#${p.name}`,
      line: 1,
    });
  }

  const FN_FROM = `from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where p.prokind = 'f' and ${NOT_SYSTEM}
        and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`;
  const fnRows = (
    await db.query<{ oid: number; schema: string; name: string; argTypes: string[]; argNames: string[] | null; definer: boolean; pinned: boolean; body: string }>(`
      select p.oid::int as oid, n.nspname::text as schema, p.proname::text as name,
             array(select format_type(t, null) from unnest(p.proargtypes::oid[]) with ordinality as u(t, i) order by i) as "argTypes",
             p.proargnames as "argNames", p.prosecdef as definer,
             exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') as pinned, p.prosrc as body
      ${FN_FROM} order by 2, 3, 1`)
  ).rows;
  const fnAcl = (
    await db.query<AclRow & { oid: number }>(`
      select p.oid::int as oid, '' as rel, coalesce(r.rolname, '') as role, x.privilege_type as privilege
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
           lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x
           left join pg_roles r on r.oid = x.grantee
      where p.prokind = 'f' and ${NOT_SYSTEM}`)
  ).rows;
  const functions: FunctionDef[] = fnRows.map((f) => ({
    schema: f.schema,
    name: f.name,
    argTypes: f.argTypes,
    argNames: f.argNames ?? [],
    securityDefiner: f.definer,
    searchPathPinned: f.pinned,
    body: f.body,
    acl: toAcl(fnAcl.filter((a) => a.oid === f.oid), "function"),
    recreatedAfterRevoke: false,
    file: `live:${f.schema}.${f.name}(${f.argTypes.join(", ")})`,
    line: 1,
  }));

  const viewRows = (
    await db.query<{ schema: string; name: string; invoker: boolean; refs: string[] }>(`
      select n.nspname::text as schema, c.relname::text as name,
             coalesce(c.reloptions, '{}') && array['security_invoker=true', 'security_invoker=on'] as invoker,
             array(select distinct rn.nspname || '.' || rc.relname
                   from pg_rewrite w join pg_depend d on d.objid = w.oid and d.classid = 'pg_rewrite'::regclass and d.refclassid = 'pg_class'::regclass
                        join pg_class rc on rc.oid = d.refobjid join pg_namespace rn on rn.oid = rc.relnamespace
                   where w.ev_class = c.oid and rc.oid <> c.oid order by 1) as refs
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('v', 'm') and ${NOT_SYSTEM} order by 1, 2`)
  ).rows;
  const views: ViewDef[] = viewRows.map((v) => ({
    schema: v.schema, name: v.name, securityInvoker: v.invoker, referencedTables: v.refs, file: `live:${v.schema}.${v.name}`, line: 1,
  }));

  const triggerRows = (
    await db.query<{ name: string; table: string; type: number; fn: string }>(`
      select t.tgname::text as name, n.nspname || '.' || c.relname as table, t.tgtype::int as type, fn.nspname || '.' || p.proname as fn
      from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
           join pg_proc p on p.oid = t.tgfoid join pg_namespace fn on fn.oid = p.pronamespace
      where not t.tgisinternal and ${NOT_SYSTEM} order by 2, 1`)
  ).rows;
  const triggers: TriggerDef[] = triggerRows.map((t) => ({
    name: t.name,
    table: t.table,
    before: (t.type & 2) !== 0,
    events: (["insert", "update", "delete"] as const).filter((_, i) => (t.type & [4, 16, 8][i]!) !== 0),
    function: t.fn,
  }));

  const revokedColumnUpdates: Schema["revokedColumnUpdates"] = [];
  for (const role of ["anon", "authenticated"]) {
    const rows = (
      await db.query<{ table: string; columns: string[] }>(`
        select n.nspname || '.' || c.relname as table,
               array(select a.attname::text from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                     and not has_column_privilege($1, c.oid, a.attnum, 'UPDATE') order by a.attnum) as columns
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where c.relkind in ('r', 'p') and ${NOT_SYSTEM} and exists (select 1 from pg_roles where rolname = $1) order by 1`, [role])
    ).rows;
    for (const r of rows) if (r.columns.length > 0) revokedColumnUpdates.push({ table: r.table, role, columns: r.columns });
  }

  // Column-level UPDATE grants: roles with UPDATE on some columns but not on the whole table.
  const columnGrants: Schema["columnGrants"] = [];
  for (const role of ["anon", "authenticated"]) {
    const rows = (
      await db.query<{ table: string; columns: string[] }>(`
        select n.nspname || '.' || c.relname as table,
               array(select a.attname::text from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                     and has_column_privilege($1, c.oid, a.attnum, 'UPDATE') order by a.attnum) as columns
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where c.relkind in ('r', 'p') and ${NOT_SYSTEM} and exists (select 1 from pg_roles where rolname = $1)
          and not has_table_privilege($1, c.oid, 'UPDATE') order by 1`, [role])
    ).rows;
    for (const r of rows) if (r.columns.length > 0) columnGrants.push({ table: r.table, role, privilege: "update", columns: r.columns });
  }

  const defaultRows = (
    await db.query<{ kind: string; schema: string | null; role: string; privileges: string[] }>(`
      select d.defaclobjtype::text as kind, n.nspname::text as schema, coalesce(r.rolname, '') as role,
             array_agg(lower(x.privilege_type) order by x.privilege_type) as privileges
      from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace,
           lateral aclexplode(d.defaclacl) x left join pg_roles r on r.oid = x.grantee
      where d.defaclobjtype in ('r', 'f') group by 1, 2, 3 order by 1, 2, 3`)
  ).rows;
  const defaultAcl: DefaultAclChange[] = defaultRows.map((d) => ({
    kind: d.kind === "r" ? "table" : "function",
    schemas: d.schema ? [d.schema] : [],
    grant: true,
    roles: [d.role === "" ? "public" : d.role],
    privileges: d.privileges,
  }));

  const configured = (
    await db.query<{ setting: string | null }>(`
      select (select split_part(c, '=', 2) from unnest(s.setconfig) c where c like 'pgrst.db_schemas=%') as setting
      from pg_db_role_setting s join pg_roles r on r.oid = s.setrole where r.rolname = 'authenticator'`)
  ).rows.find((r) => r.setting)?.setting;
  const exposedSchemas = configured ? configured.split(",").map((s) => s.trim()).filter(Boolean) : ["public"];

  return {
    functions, defaultAcl, tables, views, policies, revokedColumnUpdates, columnGrants, triggers,
    exposedSchemas, migrationCount: 0, hasSupabaseConfig: false,
  };
}

export class PrivilegedRoleError extends Error {
  constructor(reasons: string[]) {
    super(
      `refusing to introspect: the connected role is privileged (${reasons.join("; ")}). ` +
        `Use a read-only role (see docs/live-mode.md), or pass --allow-privileged-role to accept the risk.`,
    );
  }
}

const PRIVILEGED_MEMBERSHIPS = ["service_role", "postgres", "supabase_admin", "supabase_auth_admin", "supabase_storage_admin"];

async function privilegeProblems(db: Queryable): Promise<string[]> {
  const { rows } = await db.query<{ super: boolean; bypass: boolean; createrole: boolean; member_of: string[]; writes: boolean }>(`
    select r.rolsuper as super, r.rolbypassrls as bypass, r.rolcreaterole as createrole,
           array(select m.rolname::text from pg_roles m where m.rolname = any($1::text[]) and pg_has_role(current_user, m.oid, 'member')) as member_of,
           exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                   where c.relkind in ('r', 'p') and ${NOT_SYSTEM} and has_table_privilege(current_user, c.oid, 'INSERT, UPDATE, DELETE')) as writes
    from pg_roles r where r.rolname = current_user`, [PRIVILEGED_MEMBERSHIPS]);
  const r = rows[0];
  if (!r) return [];
  return [
    ...(r.super ? ["superuser"] : []),
    ...(r.bypass ? ["BYPASSRLS"] : []),
    ...(r.createrole ? ["CREATEROLE"] : []),
    ...r.member_of.map((m) => `member of ${m}`),
    ...(r.writes ? ["can write to tables"] : []),
  ];
}

/**
 * Runs `work` inside `BEGIN READ ONLY` with a statement timeout; the transaction is always ended. A privileged
 * role is refused unless `allowPrivilegedRole` is set.
 */
export async function withReadOnly<T>(db: Queryable, options: IntrospectOptions, work: () => Promise<T>): Promise<T> {
  const timeout = Math.max(1, Math.floor(options.statementTimeoutMs ?? 15_000));
  await db.query("BEGIN READ ONLY");
  try {
    await db.query(`SET LOCAL statement_timeout = ${timeout}`);
    if (!options.allowPrivilegedRole) {
      const problems = await privilegeProblems(db);
      if (problems.length > 0) throw new PrivilegedRoleError(problems);
    }
    const result = await work();
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}

/** Reads the deployed database into the Schema model. Only fixed, parameterless catalog queries run. */
export const introspect = (db: Queryable, options: IntrospectOptions = {}): Promise<Schema> => withReadOnly(db, options, () => read(db));
