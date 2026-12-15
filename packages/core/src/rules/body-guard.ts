import type { FunctionDef } from "../sql/schema.js";

/**
 * What a function body does to check its caller.
 * - `strong`: ties the caller to the target (`auth.uid() = p_user_id`) or requires an admin/service role.
 * - `weak`: mentions `auth.uid()` or `auth.role()` but only to require a login, so any user can still pass any id.
 */
export type BodyGuard = "none" | "weak" | "strong";

const STRONG = [
  /auth\.uid\(\)\s*(=|<>|!=|is\s+(not\s+)?distinct\s+from)/i,
  /(=|<>|!=)\s*auth\.uid\(\)/i,
  /auth\.role\(\)\s*=\s*'service_role'/i,
  /\b(is_admin|is_service_role|has_role|has_permission|is_org_admin|is_super_admin|check_admin)\w*\s*\(/i,
  /current_setting\(\s*'request\.jwt\.claim\.role'/i,
];

export function bodyGuard(fn: FunctionDef): BodyGuard {
  const body = fn.body.replace(/\(\s*select\s+(auth\.\w+\(\))\s*\)/gi, "$1");
  if (STRONG.some((re) => re.test(body))) return "strong";
  if (/auth\.(uid|role|jwt)\(\)/i.test(body)) return "weak";
  return "none";
}
