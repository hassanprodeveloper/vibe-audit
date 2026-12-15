import { enrichFinding, type Acl, type Finding, type FunctionDef, type PolicyDef, type Schema } from "@hassanprodeveloper/core";

const TYPE_ALIASES: Record<string, string> = {
  timestamptz: "timestamp with time zone",
  timestamp: "timestamp without time zone",
  timetz: "time with time zone",
  varchar: "character varying",
  bpchar: "character",
  int: "integer",
  decimal: "numeric",
};
const norm = (t: string): string => TYPE_ALIASES[t.toLowerCase()] ?? t.toLowerCase();
const fnKey = (f: FunctionDef): string => `${f.schema}.${f.name}(${f.argTypes.map(norm).join(",")})`;
const signature = (f: FunctionDef): string => `${f.schema}.${f.name}(${f.argTypes.join(", ")})`;
const policyKey = (p: PolicyDef): string => `${p.table}#${p.name}`;
const tableKey = (t: { schema: string; name: string }): string => `${t.schema}.${t.name}`;
const ROLES = ["public", "anon", "authenticated"] as const;
const execList = (acl: Acl): string => ROLES.filter((r) => acl[r].has("execute")).join(", ") || "nobody";
const sameExecute = (a: Acl, b: Acl): boolean => ROLES.every((r) => a[r].has("execute") === b[r].has("execute"));
const exposedToApi = (acl: Acl): boolean => acl.public.has("execute") || acl.anon.has("execute") || acl.authenticated.has("execute");

/**
 * Compares the Schema replayed from migrations with the Schema read from the live database.
 * Findings point at the live object (`live:...`) unless the object only exists in the migrations.
 */
export function detectDrift(migrations: Schema, live: Schema): Finding[] {
  // Without migrations every live object would be "absent"; SUPA-011 already reports missing migrations.
  if (migrations.migrationCount === 0) return [];
  const out: Finding[] = [];
  const push = (f: Omit<Finding, "source" | "line"> & { line?: number }): void => {
    out.push(enrichFinding({ line: 1, ...f, source: "live" }));
  };

  const livePolicies = new Map(live.policies.map((p) => [policyKey(p), p]));
  const migrationPolicies = new Map(migrations.policies.map((p) => [policyKey(p), p]));
  for (const p of live.policies) {
    if (migrationPolicies.has(policyKey(p))) continue;
    push({
      ruleId: "DRIFT-001", severity: "high", confidence: "high", file: p.file,
      message:
        `Policy "${p.name}" on ${p.table} (${p.command}, to ${p.roles.join(", ")}) exists in the live database but in no migration. ` +
        `It was created outside version control, so reviews of the migrations do not cover it.`,
      fix: { type: "sql", code: `drop policy "${p.name}" on ${p.table};` },
    });
  }
  for (const p of migrations.policies) {
    if (livePolicies.has(policyKey(p))) continue;
    const table = live.tables.find((t) => tableKey(t) === p.table);
    if (!table) continue; // the whole table is missing live; nothing meaningful to compare
    push({
      ruleId: "DRIFT-001", severity: "high", confidence: "high", file: p.file, line: p.line,
      message: `Policy "${p.name}" on ${p.table} is in the migrations but missing from the live database, so production does not enforce what the repository says.`,
      fix: { type: "sql", code: `-- re-apply the policy from ${p.file}:${p.line}\n-- or, if it was removed on purpose, add a migration that drops it: drop policy "${p.name}" on ${p.table};` },
    });
  }

  for (const t of migrations.tables) {
    const deployed = live.tables.find((x) => tableKey(x) === tableKey(t));
    if (!deployed || !t.rlsEnabled || deployed.rlsEnabled) continue;
    push({
      ruleId: "DRIFT-002", severity: "critical", confidence: "high", file: deployed.file,
      message: `Table ${tableKey(t)} has row level security enabled in the migrations (${t.file}:${t.line}) but disabled in the live database, so its rows are open to every caller the table grants reach.`,
      fix: { type: "sql", code: `alter table ${tableKey(t)} enable row level security;` },
    });
  }

  const liveFns = new Map(live.functions.map((f) => [fnKey(f), f]));
  for (const f of migrations.functions) {
    const deployed = liveFns.get(fnKey(f));
    if (!deployed) continue;
    const differences: string[] = [];
    if (!sameExecute(f.acl, deployed.acl)) differences.push(`EXECUTE is granted to ${execList(deployed.acl)} live but to ${execList(f.acl)} in the migrations`);
    if (f.securityDefiner !== deployed.securityDefiner) differences.push(`SECURITY DEFINER is ${deployed.securityDefiner ? "on" : "off"} live but ${f.securityDefiner ? "on" : "off"} in the migrations`);
    if (f.searchPathPinned !== deployed.searchPathPinned) differences.push(`search_path is ${deployed.searchPathPinned ? "pinned" : "not pinned"} live but ${f.searchPathPinned ? "pinned" : "not pinned"} in the migrations`);
    if (differences.length === 0) continue;
    const widened = !exposedToApi(f.acl) && exposedToApi(deployed.acl) && deployed.securityDefiner;
    const fix = !sameExecute(f.acl, deployed.acl) && !exposedToApi(f.acl)
      ? `revoke execute on function ${signature(f)} from public, anon, authenticated;`
      : !f.searchPathPinned || f.searchPathPinned === deployed.searchPathPinned
        ? `-- make the live function match ${f.file}:${f.line}`
        : `alter function ${signature(f)} set search_path = '';`;
    push({
      ruleId: "DRIFT-003", severity: widened ? "critical" : "high", confidence: "high", file: deployed.file,
      message: `Function ${signature(f)} differs from its migration (${f.file}:${f.line}): ${differences.join("; ")}.`,
      fix: { type: "sql", code: fix },
    });
  }

  const known = new Set(migrations.tables.map(tableKey));
  for (const t of live.tables) {
    if (known.has(tableKey(t)) || !live.exposedSchemas.includes(t.schema)) continue;
    push({
      ruleId: "DRIFT-004", severity: "medium", confidence: "high", file: t.file,
      message: `Table ${tableKey(t)} exists in the live database but in no migration, so its security posture is unknown to the repository (RLS is ${t.rlsEnabled ? "enabled" : "disabled"} live).`,
      fix: { type: "sql", code: `-- capture it in a migration so it is reviewed: supabase db diff -f capture_${t.name}` },
    });
  }
  const knownFns = new Set(migrations.functions.map(fnKey));
  for (const f of live.functions) {
    if (knownFns.has(fnKey(f)) || !live.exposedSchemas.includes(f.schema)) continue;
    push({
      ruleId: "DRIFT-004", severity: "medium", confidence: "high", file: f.file,
      message: `Function ${signature(f)} exists in the live database but in no migration, so its security posture is unknown to the repository (${f.securityDefiner ? "SECURITY DEFINER" : "SECURITY INVOKER"}, EXECUTE for ${execList(f.acl)}).`,
      fix: { type: "sql", code: `-- capture it in a migration so it is reviewed: supabase db diff -f capture_${f.name}` },
    });
  }
  return out;
}
