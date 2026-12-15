import { parse, loadModule } from "libpg-query";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { columnRefs, exprFacts, mentionsAuthUid, str, type Node } from "./ast.js";
import { listMigrations } from "./migrations.js";
import { applyAcl, defaultAcl, hasPrivilege, sameAcl, type Acl, type DefaultAclChange } from "./acl.js";

export interface FunctionDef {
  schema: string;
  name: string;
  /** Parameter types as written in SQL (for example `uuid`, `integer`). */
  argTypes: string[];
  argNames: string[];
  securityDefiner: boolean;
  /** True when the function sets `search_path` in its definition. */
  searchPathPinned: boolean;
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
  rlsEnabled: boolean;
  /** Table privileges (select, insert, update, delete) held by PUBLIC, anon and authenticated. */
  acl: Acl;
  /** Roles a migration granted privileges to with an explicit GRANT (so the grant is visible, not assumed). */
  explicitGrants: Set<string>;
  /** SQL comments next to the CREATE TABLE plus any COMMENT ON TABLE text. */
  comments: string;
  file: string;
  line: number;
}

export interface ViewDef {
  schema: string;
  name: string;
  securityInvoker: boolean;
  /** `schema.table` names the view's query reads from. */
  referencedTables: string[];
  file: string;
  line: number;
}

export interface PolicyDef {
  /** `schema.table` */
  table: string;
  name: string;
  /** `all`, `select`, `insert`, `update` or `delete` */
  command: string;
  permissive: boolean;
  /** Lowercase role names from `TO ...`; `["public"]` when omitted. */
  roles: string[];
  /** True when the USING expression calls auth.uid(). */
  usingScopedToUser: boolean;
  /** True when the WITH CHECK expression calls auth.uid(). */
  withCheckScopedToUser: boolean;
  /** Column names referenced by the WITH CHECK expression. */
  withCheckColumns: string[];
  /** USING or WITH CHECK is the literal `true`. */
  usingTrue: boolean;
  withCheckTrue: boolean;
  /** Column compared with auth.uid() in USING, for example `user_id`. */
  usingOwnerColumn?: string | undefined;
  /** USING only checks that the caller is logged in. */
  usingAuthenticatedOnly: boolean;
  withCheckAuthenticatedOnly: boolean;
  /** The policy expressions mention `service_role`. */
  mentionsServiceRole: boolean;
  /** SQL comments next to the policy plus any COMMENT ON POLICY text. */
  comments: string;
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
  views: ViewDef[];
  policies: PolicyDef[];
  /** Schemas Supabase exposes through the Data API (`[api] schemas` in config.toml, default `public`). */
  exposedSchemas: string[];
  /** Number of committed migration files. */
  migrationCount: number;
  /** True when `supabase/config.toml` exists. */
  hasSupabaseConfig: boolean;
  /** Column-level UPDATE privileges revoked from a role: `schema.table` -> role -> columns. */
  revokedColumnUpdates: { table: string; role: string; columns: string[] }[];
  /** Column-level grants (`GRANT UPDATE (a, b) ON t TO role`), per privilege. */
  columnGrants: { table: string; role: string; privilege: string; columns: string[] }[];
  triggers: TriggerDef[];
}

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

function applyColumnGrant(schema: Schema, grant: Node): void {
  if (grant.is_grant !== true || grant.objtype !== "OBJECT_TABLE") return;
  for (const priv of (grant.privileges as { AccessPriv: Node }[]) ?? []) {
    const columns = ((priv.AccessPriv.cols as unknown[]) ?? []).map(str);
    if (columns.length === 0) continue;
    for (const target of (grant.objects as { RangeVar: { schemaname?: string; relname: string } }[]) ?? []) {
      for (const role of roleNames(grant)) {
        schema.columnGrants.push({ table: `${target.RangeVar.schemaname ?? "public"}.${target.RangeVar.relname}`, role, privilege: String(priv.AccessPriv.priv_name), columns });
      }
    }
  }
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

const relKey = (rel: { schemaname?: string; relname: string }): string => `${rel.schemaname ?? "public"}.${rel.relname}`;

/** `-- comment` and block comment text inside a chunk of SQL. */
function commentText(chunk: string): string {
  const out: string[] = [];
  for (const m of chunk.matchAll(/--([^\n]*)|\/\*([\s\S]*?)\*\//g)) out.push((m[1] ?? m[2] ?? "").trim());
  return out.join(" ");
}

/** Comments directly above a statement (no blank line between) and directly after it. */
function adjacentComments(sql: string, start: number, end: number, nextStart: number): string {
  const before = sql.slice(0, start).split("\n");
  const block: string[] = [];
  for (let i = before.length - 2; i >= 0 && before[i]!.trim() !== ""; i--) block.unshift(before[i]!);
  const afterLines = sql.slice(end, nextStart).replace(/^\s*;/, "").split("\n");
  const after: string[] = [];
  for (let i = 0; i < afterLines.length; i++) {
    if (i > 0 && afterLines[i]!.trim() === "") break;
    after.push(afterLines[i]!);
  }
  return commentText(block.join("\n") + "\n" + after.join("\n"));
}

const parseSchemas = (config: string): string[] => {
  const match = /\[api\][^\[]*?\bschemas\s*=\s*\[([^\]]*)\]/.exec(config);
  return match ? [...match[1]!.matchAll(/"([^"]+)"|'([^']+)'/g)].map((m) => m[1] ?? m[2]!) : ["public"];
};

function applyTableGrant(schema: Schema, grant: Node): void {
  if (grant.objtype !== "OBJECT_TABLE") return;
  const privileges = (grant.privileges as { AccessPriv: Node }[]) ?? [];
  if (privileges.some((p) => ((p.AccessPriv.cols as unknown[]) ?? []).length > 0)) return;
  const allInSchema = grant.targtype === "ACL_TARGET_ALL_IN_SCHEMA";
  for (const target of (grant.objects as Node[]) ?? []) {
    const rel = target.RangeVar as { schemaname?: string; relname: string } | undefined;
    const tables = allInSchema
      ? schema.tables.filter((t) => t.schema === str(target))
      : schema.tables.filter((t) => rel && `${t.schema}.${t.name}` === relKey(rel));
    for (const table of tables) {
      applyAcl(table.acl, "table", grant.is_grant === true, roleNames(grant), privilegeNames(grant));
      if (grant.is_grant === true) roleNames(grant).forEach((r) => table.explicitGrants.add(r));
    }
  }
}

const listParts = (target: unknown): string[] => ((target as { List: { items: unknown[] } }).List.items ?? []).map(str);
const qualified = (parts: string[]): string => (parts.length > 1 ? parts.join(".") : `public.${parts[0]}`);

export async function buildSchema(root: string): Promise<Schema> {
  await loadModule();
  const names = (await listMigrations(root)).map((m) => m.file);
  const config = await readFile(join(root, "supabase", "config.toml"), "utf8").catch(() => "");
  const schema: Schema = {
    functions: [],
    defaultAcl: [],
    tables: [],
    views: [],
    policies: [],
    revokedColumnUpdates: [],
    columnGrants: [],
    triggers: [],
    exposedSchemas: parseSchemas(config),
    migrationCount: names.length,
    hasSupabaseConfig: config !== "",
  };

  for (const file of names) {
    const sql = await readFile(join(root, file), "utf8");
    const { stmts } = (await parse(sql)) as { stmts: { stmt: Node; stmt_location?: number; stmt_len?: number }[] };
    for (const [index, { stmt, stmt_location = 0, stmt_len }] of stmts.entries()) {
      const end = stmt_len === undefined ? sql.length : stmt_location + stmt_len;
      const nextStart = stmts[index + 1]?.stmt_location ?? sql.length;
      const where = { file, line: lineOf(sql, stmt_location) };
      const trigger = stmt.CreateTrigStmt as Node | undefined;
      if (trigger) {
        const rel = trigger.relation as { schemaname?: string; relname: string };
        const fn = (trigger.funcname as unknown[]).map(str);
        const mask = Number(trigger.events);
        schema.triggers.push({
          name: String(trigger.trigname),
          table: relKey(rel),
          before: (Number(trigger.timing) & 2) !== 0,
          events: (["insert", "update", "delete"] as const).filter((_, i) => (mask & [4, 16, 8][i]!) !== 0),
          function: `${fn.length > 1 ? fn[0] : "public"}.${fn[fn.length - 1]}`,
        });
        continue;
      }
      const grant = stmt.GrantStmt as Node | undefined;
      if (grant) {
        applyColumnRevoke(schema, grant);
        applyColumnGrant(schema, grant);
        applyFunctionGrant(schema, grant);
        applyTableGrant(schema, grant);
        continue;
      }
      const defaults = stmt.AlterDefaultPrivilegesStmt as Node | undefined;
      if (defaults) {
        applyDefaultPrivileges(schema, defaults);
        continue;
      }
      const drop = stmt.DropStmt as Node | undefined;
      if (drop) {
        const targets = (drop.objects as Node[]) ?? [];
        if (drop.removeType === "OBJECT_FUNCTION") {
          const gone = new Set(targets.flatMap((t) => matchFunctions(schema, t)));
          schema.functions = schema.functions.filter((f) => !gone.has(f));
        }
        if (drop.removeType === "OBJECT_POLICY") {
          for (const target of targets) {
            const parts = listParts(target);
            schema.policies = schema.policies.filter((p) => !(p.table === qualified(parts.slice(0, -1)) && p.name === parts.at(-1)));
          }
        }
        if (drop.removeType === "OBJECT_TRIGGER") {
          for (const target of targets) {
            const parts = listParts(target);
            schema.triggers = schema.triggers.filter((t) => !(t.table === qualified(parts.slice(0, -1)) && t.name === parts.at(-1)));
          }
        }
        if (drop.removeType === "OBJECT_TABLE") {
          for (const target of targets) {
            const key = qualified(listParts(target));
            schema.tables = schema.tables.filter((t) => `${t.schema}.${t.name}` !== key);
            schema.policies = schema.policies.filter((p) => p.table !== key);
            schema.triggers = schema.triggers.filter((t) => t.table !== key);
          }
        }
        if (drop.removeType === "OBJECT_VIEW") {
          for (const target of targets) {
            const key = qualified(listParts(target));
            schema.views = schema.views.filter((v) => `${v.schema}.${v.name}` !== key);
          }
        }
        continue;
      }
      const alter = stmt.AlterTableStmt as Node | undefined;
      if (alter) {
        const rel = alter.relation as { schemaname?: string; relname: string };
        const table = schema.tables.find((t) => `${t.schema}.${t.name}` === relKey(rel));
        const view = schema.views.find((v) => `${v.schema}.${v.name}` === relKey(rel));
        for (const { AlterTableCmd: cmd } of (alter.cmds as { AlterTableCmd: Node }[]) ?? []) {
          if (cmd.subtype === "AT_AddColumn" && table) table.columns.push(String((cmd.def as { ColumnDef: Node }).ColumnDef.colname));
          if (cmd.subtype === "AT_DropColumn" && table) table.columns = table.columns.filter((c) => c !== cmd.name);
          if (cmd.subtype === "AT_EnableRowSecurity" && table) table.rlsEnabled = true;
          if (cmd.subtype === "AT_DisableRowSecurity" && table) table.rlsEnabled = false;
          if (cmd.subtype === "AT_SetRelOptions" && view) {
            for (const opt of ((cmd.def as { List?: { items: { DefElem: Node }[] } }).List?.items) ?? []) {
              if (opt.DefElem.defname === "security_invoker") view.securityInvoker = isTruthy(opt.DefElem.arg);
            }
          }
        }
        continue;
      }
      const alterFn = stmt.AlterFunctionStmt as Node | undefined;
      if (alterFn) {
        const pins = ((alterFn.actions as { DefElem: Node }[]) ?? []).some(
          (a) => a.DefElem.defname === "set" && (a.DefElem.arg as { VariableSetStmt?: Node })?.VariableSetStmt?.name === "search_path",
        );
        if (pins) for (const fn of matchFunctions(schema, { ObjectWithArgs: alterFn.func })) fn.searchPathPinned = true;
        continue;
      }
      const comment = stmt.CommentStmt as Node | undefined;
      if (comment) {
        const parts = listParts(comment.object);
        const text = String(comment.comment ?? "");
        if (comment.objtype === "OBJECT_TABLE") {
          const table = schema.tables.find((t) => `${t.schema}.${t.name}` === qualified(parts));
          if (table) table.comments += ` ${text}`;
        }
        if (comment.objtype === "OBJECT_POLICY") {
          const policy = schema.policies.find((p) => p.table === qualified(parts.slice(0, -1)) && p.name === parts.at(-1));
          if (policy) policy.comments += ` ${text}`;
        }
        continue;
      }
      const createView = stmt.ViewStmt as Node | undefined;
      if (createView) {
        const view = createView.view as { schemaname?: string; relname: string };
        const options = (createView.options as { DefElem: Node }[]) ?? [];
        schema.views = schema.views.filter((v) => `${v.schema}.${v.name}` !== relKey(view));
        schema.views.push({
          schema: view.schemaname ?? "public",
          name: view.relname,
          referencedTables: rangeVars(createView.query),
          securityInvoker: options.some((o) => o.DefElem.defname === "security_invoker" && isTruthy(o.DefElem.arg)),
          ...where,
        });
        continue;
      }
      const createTable = stmt.CreateStmt as Node | undefined;
      if (createTable) {
        const rel = createTable.relation as { schemaname?: string; relname: string; relpersistence?: string };
        if (rel.relpersistence === "t" || schema.tables.some((t) => `${t.schema}.${t.name}` === relKey(rel))) continue;
        const tableSchema = rel.schemaname ?? "public";
        schema.tables.push({
          schema: tableSchema,
          name: rel.relname,
          columns: ((createTable.tableElts as Node[]) ?? [])
            .map((e) => (e.ColumnDef as { colname?: string } | undefined)?.colname)
            .filter((c): c is string => typeof c === "string"),
          rlsEnabled: false,
          acl: defaultAcl("table", tableSchema, schema.defaultAcl),
          explicitGrants: new Set(),
          comments: adjacentComments(sql, stmt_location, end, nextStart),
          ...where,
        });
        continue;
      }
      const createPolicy = stmt.CreatePolicyStmt as Node | undefined;
      if (createPolicy) {
        const table = createPolicy.table as { schemaname?: string; relname: string };
        const key = relKey(table);
        const policyName = String(createPolicy.policy_name);
        const using = exprFacts(createPolicy.qual);
        const check = exprFacts(createPolicy.with_check);
        const roles = ((createPolicy.roles as { RoleSpec: Node }[]) ?? []).map((r) =>
          r.RoleSpec.roletype === "ROLESPEC_PUBLIC" ? "public" : String(r.RoleSpec.rolename).toLowerCase(),
        );
        schema.policies = schema.policies.filter((p) => !(p.table === key && p.name === policyName));
        schema.policies.push({
          table: key,
          name: policyName,
          command: String(createPolicy.cmd_name ?? "all"),
          permissive: createPolicy.permissive === true,
          roles: roles.length > 0 ? roles : ["public"],
          usingScopedToUser: mentionsAuthUid(createPolicy.qual),
          withCheckScopedToUser: mentionsAuthUid(createPolicy.with_check),
          withCheckColumns: columnRefs(createPolicy.with_check),
          usingTrue: using.isTrue,
          withCheckTrue: check.isTrue,
          usingOwnerColumn: using.ownerColumn,
          usingAuthenticatedOnly: using.authenticatedOnly,
          withCheckAuthenticatedOnly: check.authenticatedOnly,
          mentionsServiceRole: using.mentionsServiceRole || check.mentionsServiceRole,
          comments: adjacentComments(sql, stmt_location, end, nextStart),
          ...where,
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
        searchPathPinned: options.some((o) => o.DefElem.defname === "set" && (o.DefElem.arg as { VariableSetStmt?: Node })?.VariableSetStmt?.name === "search_path"),
        body,
        acl: fresh,
        recreatedAfterRevoke: previous !== undefined && !sameAcl(previous.acl, fresh),
        ...where,
      });
    }
  }
  return schema;
}

function rangeVars(node: unknown): string[] {
  const found: string[] = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      const rv = (n as { RangeVar?: { schemaname?: string; relname: string } }).RangeVar;
      if (rv) found.push(relKey(rv));
      Object.values(n).forEach(walk);
    }
  };
  walk(node);
  return found;
}

function isTruthy(arg: unknown): boolean {
  const v = str(arg) || String((arg as { Boolean?: { boolval?: boolean } })?.Boolean?.boolval ?? "");
  return /^(true|on|1|yes)$/i.test(v);
}
