import type { Finding } from "../types.js";
import type { Schema } from "../sql/schema.js";

const PRIVILEGED = /\b(credits?|balance|tokens?|plan|role)\b/i;
const API_ROLES = ["public", "anon", "authenticated"];
const MUTATES = /\bupdate\b[^;]*\bset\b[^;]*/i;

export function supa008(schema: Schema): Finding[] {
  return schema.functions
    .filter((f) => f.securityDefiner && API_ROLES.some((r) => !f.revokedFrom.has(r)) && MUTATES.test(f.body) && PRIVILEGED.test(f.body))
    .map((f): Finding => ({
      ruleId: "SUPA-008",
      severity: "critical",
      confidence: "high",
      file: f.file,
      line: f.line,
      message: `SECURITY DEFINER function ${f.schema}.${f.name} changes credits or plans and is executable by anon and authenticated users.`,
      fix: {
        type: "sql",
        code: `revoke execute on function ${f.schema}.${f.name}(${f.argTypes.join(", ")}) from public, anon, authenticated;`,
      },
    }));
}
