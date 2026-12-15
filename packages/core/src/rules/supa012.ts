import type { Finding } from "../types.js";
import type { Schema } from "../sql/schema.js";
import { DOCUMENTED_PUBLIC } from "./public-by-design.js";

/** Personal data and money columns. `price` is deliberately absent: catalog prices are normally public. */
const SENSITIVE_COLUMN =
  /^(email|.+_email|phone|.+_phone|mobile|address|.+_address|dob|date_of_birth|birth_date|ssn|tax_id|ip_address|stripe_customer_id|balance|.+_balance|credits?|salary|payout|earnings|iban|card_last4)$/i;
const OWNER_COLUMNS = ["user_id", "owner_id", "created_by", "author_id", "profile_id"];

export function supa012(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const policy of schema.policies) {
    if (!policy.permissive || policy.command !== "select" || !policy.usingTrue) continue;
    if (!policy.roles.some((r) => r === "anon" || r === "public")) continue;
    const table = schema.tables.find((t) => `${t.schema}.${t.name}` === policy.table);
    if (!table || !table.rlsEnabled || DOCUMENTED_PUBLIC.test(`${policy.comments} ${table.comments}`)) continue;
    const sensitive = table.columns.filter((c) => SENSITIVE_COLUMN.test(c));
    if (sensitive.length === 0) continue;

    const owner = table.columns.find((c) => OWNER_COLUMNS.includes(c)) ?? (table.columns.includes("id") ? "id" : undefined);
    findings.push({
      ruleId: "SUPA-012",
      severity: "high",
      confidence: "high",
      file: policy.file,
      line: policy.line,
      message: `Policy "${policy.name}" lets anyone, including anonymous visitors, read every row of ${policy.table}, which stores ${sensitive.join(", ")}.`,
      fix: {
        type: "sql",
        code: [
          `drop policy "${policy.name}" on ${policy.table};`,
          owner
            ? `create policy "${policy.name}" on ${policy.table} for select to authenticated using (auth.uid() = ${owner});`
            : `-- Re-create it with a predicate that limits rows to their owner.`,
          `-- To publish some fields, expose only the non-sensitive columns through a view or RPC instead.`,
        ].join("\n"),
      },
    });
  }
  return findings;
}
