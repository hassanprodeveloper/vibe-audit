import type { Finding } from "../types.js";
import { bodyGuard } from "./body-guard.js";
import { canExecute, type FunctionDef, type Schema } from "../sql/schema.js";

const PRIVILEGED = /\b(credits?|balance|tokens?|plan|role)\b/i;
const MUTATES = /\bupdate\b[^;]*\bset\b[^;]*/i;

const signature = (f: FunctionDef): string => `${f.schema}.${f.name}(${f.argTypes.join(", ")})`;

const partlyRevoked = (f: FunctionDef): boolean => !f.acl.public.has("execute") || !f.acl.anon.has("execute") || !f.acl.authenticated.has("execute");

export function supa008(schema: Schema): Finding[] {
  return schema.functions
    .filter(
      (f) =>
        f.securityDefiner &&
        (canExecute(f, "anon") || canExecute(f, "authenticated")) &&
        MUTATES.test(f.body) &&
        PRIVILEGED.test(f.body) &&
        bodyGuard(f) !== "strong",
    )
    .map((f): Finding => ({
      ruleId: "SUPA-008",
      severity: "critical",
      confidence: f.recreatedAfterRevoke || bodyGuard(f) === "weak" ? "medium" : "high",
      file: f.file,
      line: f.line,
      message:
        `SECURITY DEFINER function ${f.schema}.${f.name} changes credits or plans and is executable by anon and authenticated users.` +
        (f.recreatedAfterRevoke
          ? " It was re-created after a REVOKE; the earlier REVOKE may not carry over, so repeat it after the last CREATE OR REPLACE."
          : "") +
        (partlyRevoked(f)
          ? " A REVOKE from only some of PUBLIC, anon and authenticated is not enough: Supabase default privileges grant EXECUTE to anon and authenticated on every new function, and PUBLIC covers both."
          : "") +
        (bodyGuard(f) === "weak"
          ? " The only check in the body is auth.uid()/auth.role() requiring a login; any signed-in user can still pass another user's id."
          : ""),
      fix: {
        type: "sql",
        code: `revoke execute on function ${signature(f)} from public, anon, authenticated;`,
      },
    }));
}
