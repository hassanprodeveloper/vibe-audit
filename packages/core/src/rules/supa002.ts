import type { Finding } from "../types.js";
import type { PolicyDef, Schema, TableDef } from "../sql/schema.js";
import { DOCUMENTED_PUBLIC } from "./public-by-design.js";

const API_ROLES = ["public", "anon", "authenticated"];
const WRITE_COMMANDS = ["all", "insert", "update", "delete"];
const FORM_TABLE = /(lead|contact|newsletter|waitlist|subscriber|analytics|feedback|signup|event)/i;
const OWNER_COLUMNS = ["user_id", "owner_id", "created_by", "author_id", "profile_id"];

const appliesToApiRoles = (p: PolicyDef): boolean => p.roles.some((r) => API_ROLES.includes(r));
const namedForServiceRole = (p: PolicyDef): boolean => /service[\s_-]?role/i.test(p.name);

function fixFor(policy: PolicyDef, table: TableDef | undefined, servicePolicy: boolean): string {
  const cmd = policy.command === "all" ? "all" : policy.command;
  const drop = `drop policy "${policy.name}" on ${policy.table};`;
  if (servicePolicy) {
    return [
      drop,
      `-- service_role bypasses RLS, so this policy is not needed. To keep it, scope it:`,
      `create policy "${policy.name}" on ${policy.table} for ${cmd} to service_role using (true) with check (true);`,
    ].join("\n");
  }
  const owner = table?.columns.find((c) => OWNER_COLUMNS.includes(c));
  if (!owner) return `${drop}\n-- Re-create it with a predicate that limits rows to their owner, for example auth.uid() = <owner column>.`;
  return [
    drop,
    `create policy "${policy.name}" on ${policy.table} for ${cmd} to authenticated using (auth.uid() = ${owner}) with check (auth.uid() = ${owner});`,
  ].join("\n");
}

export function supa002(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const policy of schema.policies) {
    if (!policy.permissive || !appliesToApiRoles(policy) || !WRITE_COMMANDS.includes(policy.command)) continue;
    const table = schema.tables.find((t) => `${t.schema}.${t.name}` === policy.table);
    if (table && !table.rlsEnabled) continue;

    const open = policy.usingTrue || policy.withCheckTrue;
    const misnamed = namedForServiceRole(policy) && !policy.roles.every((r) => r === "service_role") && !policy.mentionsServiceRole;
    if (!open && !misnamed) continue;

    const documented = DOCUMENTED_PUBLIC.test(`${policy.comments} ${table?.comments ?? ""}`);
    const insertOnly = policy.command === "insert";
    if (insertOnly && documented) continue;

    const who = policy.roles.includes("anon") || policy.roles.includes("public") ? "anyone, including anonymous visitors" : "any signed-in user";
    const intentionalForm = insertOnly && FORM_TABLE.test(policy.table);
    findings.push({
      ruleId: "SUPA-002",
      severity: intentionalForm ? "low" : "critical",
      confidence: intentionalForm ? "low" : "high",
      file: policy.file,
      line: policy.line,
      message:
        `Policy "${policy.name}" on ${policy.table} ${open ? `allows ${policy.command === "all" ? "every operation" : policy.command} with no row restriction` : "has no role or row restriction"} for ${who}.` +
        (misnamed ? ` Its name says service role, but it has no TO service_role clause and no auth.role() check, so it applies to everyone.` : "") +
        (intentionalForm ? ` This looks like an intentional public form; document it with a comment ("public by design") if so.` : ""),
      fix: { type: "sql", code: fixFor(policy, table, misnamed) },
    });
  }
  return findings;
}
