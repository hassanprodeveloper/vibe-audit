import { parse, loadModule } from "libpg-query";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export interface FunctionDef {
  schema: string;
  name: string;
  securityDefiner: boolean;
  body: string;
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

function lineOf(sql: string, location: number): number {
  let i = location;
  while (i < sql.length && /\s/.test(sql[i]!)) i++;
  return sql.slice(0, i).split("\n").length;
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
      const create = stmt.CreateFunctionStmt as Node | undefined;
      if (!create) continue;
      const funcname = (create.funcname as unknown[]).map(str);
      const options = (create.options as { DefElem: Node }[]) ?? [];
      const opt = (n: string) => options.find((o) => o.DefElem.defname === n)?.DefElem.arg as Node | undefined;
      const body = ((opt("as") as { List?: { items: unknown[] } })?.List?.items ?? []).map(str).join("\n");
      schema.functions.push({
        schema: funcname.length > 1 ? funcname[0]! : "public",
        name: funcname[funcname.length - 1]!,
        securityDefiner: (opt("security") as { Boolean?: { boolval?: boolean } })?.Boolean?.boolval === true,
        body,
        file: `supabase/migrations/${name}`,
        line: lineOf(sql, stmt_location),
      });
    }
  }
  return schema;
}
