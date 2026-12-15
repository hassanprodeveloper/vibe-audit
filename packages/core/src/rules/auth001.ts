import { hasPrivilege } from "../sql/acl.js";
import type { PolicyDef, Schema } from "../sql/schema.js";
import type { Finding } from "../types.js";
import { isClientModule } from "./client-module.js";
import type { ProjectRule } from "./project-rule.js";

const ADMIN_GATE = /\b(isAdmin|is_admin|isSuperAdmin|useIsAdmin|isOwnerAdmin)\b|\brole\s*[!=]==?\s*["'](admin|super_?admin|owner)["']|hasRole\(\s*["']admin/;
const TABLE_CALL = /\.from\(\s*["'`](\w+)["'`]\s*\)/g;
const RPC_CALL = /\.rpc\(\s*["'`](\w+)["'`]/g;
const ROLE_CHECK_IN_BODY = /auth\.uid\(\)|has_role|is_admin|auth\.jwt\(\)|current_user|session_user|raise\s+exception/i;

const forSignedIn = (p: PolicyDef): boolean => p.permissive && p.roles.some((r) => r === "public" || r === "anon" || r === "authenticated");
const loginOnly = (p: PolicyDef): boolean => p.usingTrue || p.usingAuthenticatedOnly || p.withCheckTrue || p.withCheckAuthenticatedOnly;

/** Tables any signed-in user can read or write: RLS off, or a policy that only checks login (or nothing). */
function openTable(schema: Schema, name: string): boolean {
  const table = schema.tables.find((t) => t.schema === "public" && t.name === name);
  if (!table) return false;
  if (!table.rlsEnabled) return hasPrivilege(table.acl, "authenticated", "select");
  return schema.policies.some((p) => p.table === `public.${name}` && forSignedIn(p) && loginOnly(p));
}

/** RPCs a signed-in user can execute whose body never looks at who is calling. */
function openRpc(schema: Schema, name: string): boolean {
  return schema.functions.some(
    (f) => f.name === name && (hasPrivilege(f.acl, "authenticated", "execute") || f.acl.public.has("execute")) && !ROLE_CHECK_IN_BODY.test(f.body),
  );
}

export const auth001: ProjectRule = ({ files, schema }) => {
  const isNext = files.some((f) => f.path === "package.json" && /"next"\s*:/.test(f.text));
  const out: Finding[] = [];
  for (const f of files) {
    if (!isClientModule(f, isNext) || !ADMIN_GATE.test(f.text)) continue;
    const tables = [...new Set([...f.text.matchAll(TABLE_CALL)].map((m) => m[1] as string))].filter((t) => openTable(schema, t));
    const rpcs = [...new Set([...f.text.matchAll(RPC_CALL)].map((m) => m[1] as string))].filter((r) => openRpc(schema, r));
    if (tables.length === 0 && rpcs.length === 0) continue;
    const lines = f.text.split("\n");
    const gateLine = lines.findIndex((l) => ADMIN_GATE.test(l) && /\bif\s*\(|&&|\?|Navigate|redirect/.test(l)) + 1 || lines.findIndex((l) => ADMIN_GATE.test(l)) + 1;
    const reach = [...tables.map((t) => `table ${t}`), ...rpcs.map((r) => `RPC ${r}()`)].join(", ");
    out.push({
      ruleId: "AUTH-001",
      severity: "high",
      confidence: "medium",
      file: f.path,
      line: gateLine,
      message: `Admin access is decided in browser code only, but ${reach} can be reached by any signed-in user through the Supabase API. Skipping the UI (or editing the isAdmin check in devtools) exposes the admin data. Enforce the role in RLS and in the RPC body.`,
      fix: {
        type: "sql",
        code: [
          "create or replace function public.has_role(uid uuid, r text) returns boolean language sql stable security definer set search_path = public as $$",
          "  select exists (select 1 from public.user_roles where user_id = uid and role = r)",
          "$$;",
          ...tables.map((t) => `create policy "Admins only" on public.${t} for select to authenticated using (public.has_role(auth.uid(), 'admin'));`),
          ...rpcs.map((r) => `-- inside ${r}(): if not public.has_role(auth.uid(), 'admin') then raise exception 'forbidden'; end if;`),
        ].join("\n"),
      },
    });
  }
  return out;
};
