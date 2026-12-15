import type { Finding } from "../types.js";
import { canExecute, type FunctionDef, type Schema } from "../sql/schema.js";

const PRIVILEGED = /\b(credits?|balance|tokens?|plan|role)\b/i;
const MUTATES = /\bupdate\b[^;]*\bset\b[^;]*/i;

const signature = (f: FunctionDef): string => `${f.schema}.${f.name}(${f.argTypes.join(", ")})`;

export function supa008(schema: Schema): Finding[] {
  return schema.functions
    .filter((f) => f.securityDefiner && (canExecute(f, "anon") || canExecute(f, "authenticated")) && MUTATES.test(f.body) && PRIVILEGED.test(f.body))
    .map((f): Finding => ({
      ruleId: "SUPA-008",
      severity: "critical",
      confidence: f.recreatedAfterRevoke ? "medium" : "high",
      file: f.file,
      line: f.line,
      message:
        `SECURITY DEFINER function ${f.schema}.${f.name} changes credits or plans and is executable by anon and authenticated users.` +
        (f.recreatedAfterRevoke
          ? " It was re-created after a REVOKE; the earlier REVOKE may not carry over, so repeat it after the last CREATE OR REPLACE."
          : ""),
      fix: {
        type: "sql",
        code: `revoke execute on function ${signature(f)} from public, anon, authenticated;`,
      },
    }));
}
