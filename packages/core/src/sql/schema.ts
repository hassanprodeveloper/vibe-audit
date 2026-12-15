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

export interface Schema {
  functions: FunctionDef[];
}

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
  const names = (await readdir(dir)).filter((n) => n.endsWith(".sql")).sort();
  const schema: Schema = { functions: [] };

  for (const name of names) {
    const sql = await readFile(join(dir, name), "utf8");
    const { stmts } = (await parse(sql)) as { stmts: { stmt: Node; stmt_location?: number }[] };
    for (const { stmt, stmt_location = 0 } of stmts) {
      const grant = stmt.GrantStmt as Node | undefined;
      if (grant) {
        applyFunctionRevoke(schema, grant);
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
