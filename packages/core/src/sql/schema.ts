import { parse, loadModule } from "libpg-query";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { applyAcl, defaultAcl, hasPrivilege, sameAcl, type Acl, type DefaultAclChange } from "./acl.js";

export interface FunctionDef {
  schema: string;
  name: string;
  /** Parameter types as written in SQL (for example `uuid`, `integer`). */
  argTypes: string[];
  argNames: string[];
  securityDefiner: boolean;
  body: string;
  /** Who can EXECUTE it in the final state: PUBLIC, or an explicit grant to the role. */
  acl: Acl;
  /** True when this definition replaced an earlier one whose privileges had been restricted. */
  recreatedAfterRevoke: boolean;
  file: string;
  line: number;
}

/** Final-state helper: can the Supabase `anon` or `authenticated` role call this function? */
export const canExecute = (fn: FunctionDef, role: "anon" | "authenticated"): boolean => hasPrivilege(fn.acl, role, "execute");

export interface TableDef {
  schema: string;
  name: string;
  columns: string[];
}

export interface PolicyDef {
  /** `schema.table` */
  table: string;
  name: string;
  /** `all`, `select`, `insert`, `update` or `delete` */
  command: string;
  /** True when the USING expression calls auth.uid(). */
  usingScopedToUser: boolean;
  /** True when the WITH CHECK expression calls auth.uid(). */
  withCheckScopedToUser: boolean;
  /** Column names referenced by the WITH CHECK expression. */
  withCheckColumns: string[];
  file: string;
  line: number;
}

export interface TriggerDef {
  name: string;
  /** `schema.table` */
  table: string;
  before: boolean;
  events: ("insert" | "update" | "delete")[];
  /** `schema.name` of the trigger function. */
  function: string;
}

export interface Schema {
  functions: FunctionDef[];
  /** `ALTER DEFAULT PRIVILEGES` seen so far, applied to objects created later. */
  defaultAcl: DefaultAclChange[];
  tables: TableDef[];
  policies: PolicyDef[];
  /** Column-level UPDATE privileges revoked from a role: `schema.table` -> role -> columns. */
  revokedColumnUpdates: { table: string; role: string; columns: string[] }[];
  triggers: TriggerDef[];
}

function columnRefs(node: unknown): string[] {
  const found: string[] = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      const ref = (n as { ColumnRef?: { fields?: unknown[] } }).ColumnRef;
      if (ref?.fields) found.push(str(ref.fields[ref.fields.length - 1]));
      Object.values(n).forEach(walk);
    }
  };
  walk(node);
  return found;
}

const mentionsAuthUid = (node: unknown): boolean => /"sval":"auth"\}\},\{"String":\{"sval":"uid"/.test(JSON.stringify(node ?? null));

interface Node {
  [key: string]: unknown;
}

const str = (n: unknown): string =>
  ((n as { String?: { sval?: string } })?.String?.sval) ?? "";

const TYPE_ALIASES: Record<string, string> = {
  int2: "smallint",
  int4: "integer",
  int8: "bigint",
  bool: "boolean",
  float8: "double precision",
  float4: "real",
  varchar: "character varying",
};

function typeName(param: Node): string {
  const names = ((param.FunctionParameter as Node).argType as { names: unknown[] }).names.map(str);
  const last = names[names.length - 1]!;
  return TYPE_ALIASES[last] ?? last;
}

function lineOf(sql: string, location: number): number {
  let i = location;
  while (i < sql.length && /\s/.test(sql[i]!)) i++;
  return sql.slice(0, i).split("\n").length;
}

function applyColumnRevoke(schema: Schema, grant: Node): void {
  if (grant.is_grant === true || grant.objtype !== "OBJECT_TABLE") return;
  const roles = ((grant.grantees as { RoleSpec: Node }[]) ?? []).map((g) =>
    g.RoleSpec.roletype === "ROLESPEC_PUBLIC" ? "public" : String(g.RoleSpec.rolename).toLowerCase(),
  );
  for (const priv of (grant.privileges as { AccessPriv: Node }[]) ?? []) {
    if (priv.AccessPriv.priv_name !== "update") continue;
    const columns = ((priv.AccessPriv.cols as unknown[]) ?? []).map(str);
    if (columns.length === 0) continue;
    for (const target of (grant.objects as { RangeVar: { schemaname?: string; relname: string } }[]) ?? []) {
      for (const role of roles) {
        schema.revokedColumnUpdates.push({ table: `${target.RangeVar.schemaname ?? "public"}.${target.RangeVar.relname}`, role, columns });
      }
    }
  }
}

function roleNames(grant: Node): string[] {
  return ((grant.grantees as { RoleSpec: Node }[]) ?? []).map((g) =>
    g.RoleSpec.roletype === "ROLESPEC_PUBLIC" ? "public" : String(g.RoleSpec.rolename).toLowerCase(),
  );
}

const privilegeNames = (grant: Node): string[] => {
  const privs = ((grant.privileges as { AccessPriv: Node }[]) ?? []).map((p) => String(p.AccessPriv.priv_name ?? "all").toLowerCase());
  return privs.length > 0 ? privs : ["all"];
};

function typeOf(t: unknown): string {
  const names = ((t as { TypeName: { names: unknown[] } }).TypeName.names ?? []).map(str);
  const last = names[names.length - 1]!;
  return TYPE_ALIASES[last] ?? last;
}

/** Functions a `GRANT/REVOKE/DROP ... FUNCTION` statement refers to (all overloads when no argument list is given). */
function matchFunctions(schema: Schema, target: Node, inSchema?: string): FunctionDef[] {
  if (inSchema !== undefined) return schema.functions.filter((f) => f.schema === inSchema);
  const owa = target.ObjectWithArgs as Node;
  const names = (owa.objname as unknown[]).map(str);
  const name = names[names.length - 1];
  const sch = names.length > 1 ? names[0] : "public";
  const args = ((owa.objargs as unknown[]) ?? []).map(typeOf);
  return schema.functions.filter(
    (f) => f.name === name && f.schema === sch && (owa.args_unspecified === true || args.join(",") === f.argTypes.join(",")),
  );
}

function applyFunctionGrant(schema: Schema, grant: Node): void {
  if (grant.objtype !== "OBJECT_FUNCTION") return;
  const allInSchema = grant.targtype === "ACL_TARGET_ALL_IN_SCHEMA";
  for (const target of (grant.objects as Node[]) ?? []) {
    for (const fn of matchFunctions(schema, target, allInSchema ? str(target) : undefined)) {
      applyAcl(fn.acl, "function", grant.is_grant === true, roleNames(grant), privilegeNames(grant));
    }
  }
}

function applyDefaultPrivileges(schema: Schema, stmt: Node): void {
  const action = stmt.action as Node;
  const kind = action.objtype === "OBJECT_FUNCTION" ? "function" : action.objtype === "OBJECT_TABLE" ? "table" : undefined;
  if (!kind) return;
  const schemas = ((stmt.options as { DefElem: Node }[]) ?? [])
    .filter((o) => o.DefElem.defname === "schemas")
    .flatMap((o) => ((o.DefElem.arg as { List: { items: unknown[] } }).List.items).map(str));
  schema.defaultAcl.push({ kind, schemas, grant: action.is_grant === true, roles: roleNames(action), privileges: privilegeNames(action) });
}

export async function buildSchema(root: string): Promise<Schema> {
  await loadModule();
  const dir = join(root, "supabase", "migrations");
  const names = (await readdir(dir).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  }))
    .filter((n) => n.endsWith(".sql"))
    .sort();
  const schema: Schema = { functions: [], defaultAcl: [], tables: [], policies: [], revokedColumnUpdates: [], triggers: [] };

  for (const name of names) {
    const sql = await readFile(join(dir, name), "utf8");
    const { stmts } = (await parse(sql)) as { stmts: { stmt: Node; stmt_location?: number }[] };
    for (const { stmt, stmt_location = 0 } of stmts) {
      const trigger = stmt.CreateTrigStmt as Node | undefined;
      if (trigger) {
        const rel = trigger.relation as { schemaname?: string; relname: string };
        const fn = (trigger.funcname as unknown[]).map(str);
        const mask = Number(trigger.events);
        schema.triggers.push({
          name: String(trigger.trigname),
          table: `${rel.schemaname ?? "public"}.${rel.relname}`,
          before: (Number(trigger.timing) & 2) !== 0,
          events: (["insert", "update", "delete"] as const).filter((_, i) => (mask & [4, 16, 8][i]!) !== 0),
          function: `${fn.length > 1 ? fn[0] : "public"}.${fn[fn.length - 1]}`,
        });
        continue;
      }
      const grant = stmt.GrantStmt as Node | undefined;
      if (grant) {
        applyColumnRevoke(schema, grant);
        applyFunctionGrant(schema, grant);
        continue;
      }
      const defaults = stmt.AlterDefaultPrivilegesStmt as Node | undefined;
      if (defaults) {
        applyDefaultPrivileges(schema, defaults);
        continue;
      }
      const drop = stmt.DropStmt as Node | undefined;
      if (drop) {
        if (drop.removeType === "OBJECT_FUNCTION") {
          const gone = new Set(((drop.objects as Node[]) ?? []).flatMap((t) => matchFunctions(schema, t)));
          schema.functions = schema.functions.filter((f) => !gone.has(f));
        }
        if (drop.removeType === "OBJECT_POLICY") {
          for (const target of (drop.objects as { List: { items: unknown[] } }[]) ?? []) {
            const parts = target.List.items.map(str);
            const policy = parts[parts.length - 1];
            const table = parts.slice(0, -1);
            const key = table.length > 1 ? table.join(".") : `public.${table[0]}`;
            schema.policies = schema.policies.filter((p) => !(p.table === key && p.name === policy));
          }
        }
        if (drop.removeType === "OBJECT_TRIGGER") {
          for (const target of (drop.objects as { List: { items: unknown[] } }[]) ?? []) {
            const parts = target.List.items.map(str);
            const trig = parts[parts.length - 1];
            const table = parts.slice(0, -1);
            const key = table.length > 1 ? table.join(".") : `public.${table[0]}`;
            schema.triggers = schema.triggers.filter((t) => !(t.table === key && t.name === trig));
          }
        }
        continue;
      }
      const alter = stmt.AlterTableStmt as Node | undefined;
      if (alter) {
        const rel = alter.relation as { schemaname?: string; relname: string };
        const table = schema.tables.find((t) => t.schema === (rel.schemaname ?? "public") && t.name === rel.relname);
        for (const { AlterTableCmd: cmd } of (alter.cmds as { AlterTableCmd: Node }[]) ?? []) {
          if (cmd.subtype === "AT_AddColumn" && table) table.columns.push(String((cmd.def as { ColumnDef: Node }).ColumnDef.colname));
          if (cmd.subtype === "AT_DropColumn" && table) table.columns = table.columns.filter((c) => c !== cmd.name);
        }
        continue;
      }
      const createTable = stmt.CreateStmt as Node | undefined;
      if (createTable) {
        const rel = createTable.relation as { schemaname?: string; relname: string };
        schema.tables.push({
          schema: rel.schemaname ?? "public",
          name: rel.relname,
          columns: ((createTable.tableElts as Node[]) ?? [])
            .map((e) => (e.ColumnDef as { colname?: string } | undefined)?.colname)
            .filter((c): c is string => typeof c === "string"),
        });
        continue;
      }
      const createPolicy = stmt.CreatePolicyStmt as Node | undefined;
      if (createPolicy) {
        const table = createPolicy.table as { schemaname?: string; relname: string };
        const key = `${table.schemaname ?? "public"}.${table.relname}`;
        schema.policies = schema.policies.filter((p) => !(p.table === key && p.name === String(createPolicy.policy_name)));
        schema.policies.push({
          table: key,
          name: String(createPolicy.policy_name),
          command: String(createPolicy.cmd_name ?? "all"),
          usingScopedToUser: mentionsAuthUid(createPolicy.qual),
          withCheckScopedToUser: mentionsAuthUid(createPolicy.with_check),
          withCheckColumns: columnRefs(createPolicy.with_check),
          file: `supabase/migrations/${name}`,
          line: lineOf(sql, stmt_location),
        });
        continue;
      }
      const create = stmt.CreateFunctionStmt as Node | undefined;
      if (!create) continue;
      const funcname = (create.funcname as unknown[]).map(str);
      const options = (create.options as { DefElem: Node }[]) ?? [];
      const opt = (n: string) => options.find((o) => o.DefElem.defname === n)?.DefElem.arg as Node | undefined;
      const body = ((opt("as") as { List?: { items: unknown[] } })?.List?.items ?? []).map(str).join("\n");
      const schemaName = funcname.length > 1 ? funcname[0]! : "public";
      const argTypes = ((create.parameters as Node[]) ?? []).map(typeName);
      const fnName = funcname[funcname.length - 1]!;
      const fresh = defaultAcl("function", schemaName, schema.defaultAcl);
      const previous = schema.functions.find((f) => f.schema === schemaName && f.name === fnName && f.argTypes.join(",") === argTypes.join(","));
      schema.functions = schema.functions.filter((f) => f !== previous);
      schema.functions.push({
        schema: schemaName,
        name: fnName,
        argTypes,
        argNames: ((create.parameters as Node[]) ?? []).map((p) => String((p.FunctionParameter as Node).name ?? "")),
        securityDefiner: (opt("security") as { Boolean?: { boolval?: boolean } })?.Boolean?.boolval === true,
        body,
        acl: fresh,
        recreatedAfterRevoke: previous !== undefined && !sameAcl(previous.acl, fresh),
        file: `supabase/migrations/${name}`,
        line: lineOf(sql, stmt_location),
      });
    }
  }
  return schema;
}
