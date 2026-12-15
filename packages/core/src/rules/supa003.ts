import type { Finding } from "../types.js";
import type { PolicyDef, Schema } from "../sql/schema.js";
import { DOCUMENTED_PUBLIC } from "./public-by-design.js";

const OWNER_COLUMNS = ["user_id", "owner_id", "created_by", "author_id", "profile_id"];
const DIRECTORY_TABLE = /(profile|member|user)s?$/i;

/** USING (true) TO authenticated is only a login check; write commands are SUPA-002's. */
function loginOnly(p: PolicyDef): boolean {
  if (p.command === "insert") return p.withCheckAuthenticatedOnly;
  if (p.usingAuthenticatedOnly) return true;
  return p.command === "select" && p.usingTrue && p.roles.length > 0 && p.roles.every((r) => r === "authenticated");
}

export function supa003(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const policy of schema.policies) {
    if (!policy.permissive || !policy.roles.some((r) => ["public", "anon", "authenticated"].includes(r)) || !loginOnly(policy)) continue;
    const table = schema.tables.find((t) => `${t.schema}.${t.name}` === policy.table);
    const owner = table?.columns.find((c) => OWNER_COLUMNS.includes(c));
    if (!table || !owner) continue;
    if (DOCUMENTED_PUBLIC.test(`${policy.comments} ${table.comments}`)) continue;

    const command = policy.command === "all" ? "every operation" : policy.command;
    const directory = policy.command === "select" && DIRECTORY_TABLE.test(table.name);
    const predicate = `auth.uid() = ${owner}`;
    findings.push({
      ruleId: "SUPA-003",
      severity: "high",
      confidence: directory ? "medium" : "high",
      file: policy.file,
      line: policy.line,
      message:
        `Policy "${policy.name}" on ${policy.table} lets any signed-in user ${command} every row: it only checks that the caller is logged in, although the table has an owner column (${owner}).` +
        (directory ? " If this is a deliberate member directory, add a comment saying it is public by design." : ""),
      fix: {
        type: "sql",
        code: [
          `drop policy "${policy.name}" on ${policy.table};`,
          `create policy "${policy.name}" on ${policy.table} for ${policy.command} to authenticated` +
            (policy.command === "insert" ? ` with check (${predicate});` : policy.command === "select" || policy.command === "delete" ? ` using (${predicate});` : ` using (${predicate}) with check (${predicate});`),
        ].join("\n"),
      },
    });
  }
  return findings;
}
