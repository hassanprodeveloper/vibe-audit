/** Roles that Supabase's Data API (PostgREST) connects as, plus PUBLIC. */
export type AclRole = "public" | "anon" | "authenticated";
export type Acl = Record<AclRole, Set<string>>;
export type ObjectKind = "table" | "function";

export const TABLE_PRIVILEGES = ["select", "insert", "update", "delete"];
const ALL_PRIVILEGES: Record<ObjectKind, string[]> = { table: TABLE_PRIVILEGES, function: ["execute"] };

export interface DefaultAclChange {
  kind: ObjectKind;
  /** Empty means every schema. */
  schemas: string[];
  grant: boolean;
  roles: string[];
  privileges: string[];
}

/**
 * Supabase grants new `public` functions and tables to anon and authenticated through default privileges,
 * and Postgres itself grants EXECUTE on new functions to PUBLIC. So revoking from PUBLIC alone is not enough.
 */
export function defaultAcl(kind: ObjectKind, schema: string, changes: DefaultAclChange[]): Acl {
  const acl: Acl = {
    public: new Set(kind === "function" ? ["execute"] : []),
    anon: new Set(ALL_PRIVILEGES[kind]),
    authenticated: new Set(ALL_PRIVILEGES[kind]),
  };
  for (const change of changes) {
    if (change.kind === kind && (change.schemas.length === 0 || change.schemas.includes(schema))) {
      applyAcl(acl, kind, change.grant, change.roles, change.privileges);
    }
  }
  return acl;
}

export function applyAcl(acl: Acl, kind: ObjectKind, grant: boolean, roles: string[], privileges: string[]): void {
  const privs = privileges.includes("all") ? ALL_PRIVILEGES[kind] : privileges.filter((p) => ALL_PRIVILEGES[kind].includes(p));
  for (const role of roles) {
    if (role !== "public" && role !== "anon" && role !== "authenticated") continue;
    for (const priv of privs) grant ? acl[role].add(priv) : acl[role].delete(priv);
  }
}

/** True when `role` can use `privilege` directly or through PUBLIC. */
export const hasPrivilege = (acl: Acl, role: "anon" | "authenticated", privilege: string): boolean =>
  acl[role].has(privilege) || acl.public.has(privilege);

export const sameAcl = (a: Acl, b: Acl): boolean =>
  (["public", "anon", "authenticated"] as const).every(
    (r) => a[r].size === b[r].size && [...a[r]].every((p) => b[r].has(p)),
  );
