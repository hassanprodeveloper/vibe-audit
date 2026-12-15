import { parse, loadModule } from "libpg-query";
import type { Node } from "./ast.js";

/** Parses a SQL expression (for example the text of `pg_get_expr`) into libpg-query's parse tree. Returns undefined when it does not parse. */
export async function parseExpression(text: string | null | undefined): Promise<Node | undefined> {
  if (!text) return undefined;
  await loadModule();
  try {
    const { stmts } = (await parse(`select ${text}`)) as { stmts: { stmt: { SelectStmt?: { targetList?: { ResTarget: { val: Node } }[] } } }[] };
    return stmts[0]?.stmt.SelectStmt?.targetList?.[0]?.ResTarget.val;
  } catch {
    return undefined;
  }
}
