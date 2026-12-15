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

const OWNERSHIP_SET = /\bupdate\b[^;]*\bset\b[^;]*?\b(owner_id|user_id|created_by|team_id|org_id|workspace_id)\s*=/i;

/** SUPA-008 variant: anonymous visitors can call a SECURITY DEFINER function that reassigns ownership. */
export function supa008Ownership(schema: Schema): Finding[] {
  return schema.functions
    .filter((f) => f.securityDefiner && canExecute(f, "anon") && bodyGuard(f) !== "strong" && OWNERSHIP_SET.test(f.body) && !(MUTATES.test(f.body) && PRIVILEGED.test(f.body)))
    .map((f): Finding => ({
      ruleId: "SUPA-008",
      severity: "high",
      confidence: bodyGuard(f) === "weak" ? "medium" : "high",
      file: f.file,
      line: f.line,
      message:
        `SECURITY DEFINER function ${f.schema}.${f.name} reassigns ${OWNERSHIP_SET.exec(f.body)?.[1]} and anon can execute it, so an unauthenticated visitor can take over other users' rows. ` +
        `Supabase grants EXECUTE to anon on new functions by default, so revoking only from PUBLIC is not enough.`,
      fix: { type: "sql", code: `revoke execute on function ${signature(f)} from public, anon, authenticated;` },
    }));
}
