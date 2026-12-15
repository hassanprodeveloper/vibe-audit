import { parse, loadModule } from "libpg-query";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export interface FunctionDef {
  schema: string;
  name: string;
  /** Parameter types as written in SQL (for example `uuid`, `integer`). */
  argTypes: string[];
  securityDefiner: boolean;
  body: string;
  /** Roles EXECUTE has been revoked from (lowercase: public, anon, authenticated, ...). */
  revokedFrom: Set<string>;
  file: string;
  line: number;
}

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
  /** Column names referenced by the WITH CHECK expression. */
  withCheckColumns: string[];
  file: string;
  line: number;
}

export interface Schema {
  functions: FunctionDef[];
  tables: TableDef[];
  policies: PolicyDef[];
  /** Column-level UPDATE privileges revoked from a role: `schema.table` -> role -> columns. */
  revokedColumnUpdates: { table: string; role: string; columns: string[] }[];
  /** Tables (`schema.table`) with a BEFORE UPDATE trigger. */
  beforeUpdateTriggers: string[];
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

function applyFunctionRevoke(schema: Schema, grant: Node): void {
  if (grant.is_grant === true || grant.objtype !== "OBJECT_FUNCTION") return;
  const roles = ((grant.grantees as { RoleSpec: Node }[]) ?? []).map((g) =>
    g.RoleSpec.roletype === "ROLESPEC_PUBLIC" ? "public" : String(g.RoleSpec.rolename).toLowerCase(),
  );
  for (const target of (grant.objects as { ObjectWithArgs: Node }[]) ?? []) {
    const names = (target.ObjectWithArgs.objname as unknown[]).map(str);
    const name = names[names.length - 1];
    const sch = names.length > 1 ? names[0] : "public";
    for (const fn of schema.functions) {
      if (fn.name === name && fn.schema === sch) roles.forEach((r) => fn.revokedFrom.add(r));
    }
  }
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
  const schema: Schema = { functions: [], tables: [], policies: [], revokedColumnUpdates: [], beforeUpdateTriggers: [] };

  for (const name of names) {
    const sql = await readFile(join(dir, name), "utf8");
    const { stmts } = (await parse(sql)) as { stmts: { stmt: Node; stmt_location?: number }[] };
    for (const { stmt, stmt_location = 0 } of stmts) {
      const trigger = stmt.CreateTrigStmt as Node | undefined;
      if (trigger) {
        const rel = trigger.relation as { schemaname?: string; relname: string };
        const isBefore = (Number(trigger.timing) & 2) !== 0;
        const isUpdate = (Number(trigger.events) & 16) !== 0;
        if (isBefore && isUpdate) schema.beforeUpdateTriggers.push(`${rel.schemaname ?? "public"}.${rel.relname}`);
        continue;
      }
      const grant = stmt.GrantStmt as Node | undefined;
      if (grant) {
        applyColumnRevoke(schema, grant);
        applyFunctionRevoke(schema, grant);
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
        schema.policies.push({
          table: `${table.schemaname ?? "public"}.${table.relname}`,
          name: String(createPolicy.policy_name),
          command: String(createPolicy.cmd_name ?? "all"),
          usingScopedToUser: mentionsAuthUid(createPolicy.qual),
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
      schema.functions.push({
        schema: funcname.length > 1 ? funcname[0]! : "public",
        name: funcname[funcname.length - 1]!,
        argTypes: ((create.parameters as Node[]) ?? []).map(typeName),
        securityDefiner: (opt("security") as { Boolean?: { boolval?: boolean } })?.Boolean?.boolval === true,
        body,
        revokedFrom: new Set(),
        file: `supabase/migrations/${name}`,
        line: lineOf(sql, stmt_location),
      });
    }
  }
  return schema;
}
