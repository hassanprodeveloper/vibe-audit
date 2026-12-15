import type { Finding } from "../types.js";
import { hasPrivilege } from "../sql/acl.js";
import type { Schema, TableDef } from "../sql/schema.js";
import { DOCUMENTED_PUBLIC } from "./public-by-design.js";

const WRITES = ["insert", "update", "delete"];
/** Migrations older than this ran when Supabase always auto-granted new public tables to the API roles. */
const ALWAYS_AUTO_GRANTED_BEFORE = "20260428";

const exposedPrivileges = (t: TableDef): string[] =>
  ["select", ...WRITES].filter((p) => hasPrivilege(t.acl, "anon", p) || hasPrivilege(t.acl, "authenticated", p));

export function supa001(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const table of schema.tables) {
    if (table.rlsEnabled || !schema.exposedSchemas.includes(table.schema)) continue;
    const exposed = exposedPrivileges(table);
    if (exposed.length === 0) continue;
    const publicByDesign = DOCUMENTED_PUBLIC.test(table.comments);
    const writable = exposed.filter((p) => WRITES.includes(p));
    if (publicByDesign && writable.length === 0) continue;

    const name = `${table.schema}.${table.name}`;
    const granted = table.explicitGrants.has("anon") || table.explicitGrants.has("authenticated") || table.explicitGrants.has("public");
    const partly = exposed.length < 4;
    const migrationDate = /(\d{8})/.exec(table.file.split("/").pop() ?? "")?.[1] ?? "";
    const surelyAutoGranted = migrationDate !== "" && migrationDate < ALWAYS_AUTO_GRANTED_BEFORE;
    const serviceOnly = /service[- _]role only/i.test(table.comments);
    findings.push({
      ruleId: "SUPA-001",
      severity: partly ? "high" : "critical",
      confidence: partly ? "medium" : granted || surelyAutoGranted ? "high" : "medium",
      file: table.file,
      line: table.line,
      message:
        `Table ${name} has row level security disabled and anon/authenticated can ${exposed.join(", ")} it through the Supabase API.` +
        (serviceOnly ? ` A comment calls it service-role only, but a comment is not access control: with RLS off, the API roles keep whatever privileges they hold.` : "") +
        (granted || surelyAutoGranted
          ? ""
          : ` No migration grants or revokes access, so this assumes Supabase's default grants. Supabase stops auto-granting new public tables on 2026-10-30 (existing projects), so verify with live introspection.`),
      fix: {
        type: "sql",
        code: [
          `alter table ${name} enable row level security;`,
          `-- Add policies for the access you want. If only server code (service_role) uses this table, also run:`,
          `revoke all on ${name} from anon, authenticated;`,
        ].join("\n"),
      },
    });
  }
  return findings;
}
