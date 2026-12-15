import type { Finding } from "../types.js";
import type { PolicyDef, Schema, TriggerDef } from "../sql/schema.js";
import { hasPrivilege } from "../sql/acl.js";
import { isPrivilegedColumn } from "./privileged.js";

const EVENTS_BY_COMMAND: Record<string, TriggerDef["events"]> = { update: ["update"], insert: ["insert"], all: ["insert", "update"] };

/** Is the owner able to write through this policy? INSERT policies carry the owner check in WITH CHECK. */
const ownerScoped = (p: PolicyDef): boolean => (p.command === "insert" ? p.withCheckScopedToUser : p.usingScopedToUser);

export function supa009(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const policy of schema.policies) {
    if (!["update", "insert", "all"].includes(policy.command) || !ownerScoped(policy)) continue;
    const table = schema.tables.find((t) => `${t.schema}.${t.name}` === policy.table);
    const events = EVENTS_BY_COMMAND[policy.command]!;
    const triggers = schema.triggers.filter((t) => t.table === policy.table && t.before && t.events.some((e) => events.includes(e)));
    const triggerBodies = triggers.map((t) => schema.functions.find((f) => `${f.schema}.${f.name}` === t.function)?.body ?? "");
    const revoked = schema.revokedColumnUpdates
      .filter((r) => r.table === policy.table && ["authenticated", "public"].includes(r.role))
      .flatMap((r) => r.columns);
    const verbName = policy.command === "insert" ? "insert" : "update";
    // Table-wide privilege revoked from signed-in users: only explicitly granted columns stay writable.
    const tableWideRevoked = table !== undefined && !hasPrivilege(table.acl, "authenticated", verbName) && !table.acl.public.has(verbName);
    const granted = schema.columnGrants
      .filter((g) => g.table === policy.table && g.privilege === verbName && ["authenticated", "public"].includes(g.role))
      .flatMap((g) => g.columns);
    const privileged = (table?.columns.filter(isPrivilegedColumn) ?? []).filter(
      (c) =>
        !revoked.includes(c) &&
        !(tableWideRevoked && !granted.includes(c)) &&
        !policy.withCheckColumns.includes(c) &&
        !triggerBodies.some((body) => new RegExp(`\\b${c}\\b`, "i").test(body)),
    );
    if (privileged.length === 0) continue;
    const verb = policy.command === "insert" ? "insert" : "update";
    const safeColumns = (table?.columns ?? []).filter((c) => c !== "id" && !isPrivilegedColumn(c));
    const unrelated = triggers.length > 0;
    findings.push({
      ruleId: "SUPA-009",
      severity: "critical",
      confidence: unrelated || policy.command === "insert" ? "medium" : "high",
      file: policy.file,
      line: policy.line,
      message:
        `Policy "${policy.name}" lets a row owner ${policy.command === "insert" ? "insert" : "update"} ${policy.table}, which also stores ${privileged.join(", ")}. Users can edit their own entitlements.` +
        (unrelated
          ? ` A BEFORE trigger exists on the table but its function does not reference ${privileged.join(", ")}, so it was not counted as a guard.`
          : ""),
      fix: {
        type: "sql",
        code: [
          `revoke ${verb} on ${policy.table} from authenticated;`,
          safeColumns.length > 0 ? `grant ${verb} (${safeColumns.join(", ")}) on ${policy.table} to authenticated;` : undefined,
          `-- ${privileged.join(" and ")} should only change through a service_role function or webhook.`,
        ]
          .filter(Boolean)
          .join("\n"),
      },
    });
  }
  return findings;
}
