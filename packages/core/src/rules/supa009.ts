import type { Finding } from "../types.js";
import type { Schema } from "../sql/schema.js";

const PRIVILEGED = ["credits", "credit", "balance", "tokens", "plan", "role"];

export function supa009(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const policy of schema.policies) {
    if (policy.command !== "update" && policy.command !== "all") continue;
    if (!policy.usingScopedToUser) continue;
    const table = schema.tables.find((t) => `${t.schema}.${t.name}` === policy.table);
    const privileged = table?.columns.filter((c) => PRIVILEGED.includes(c)) ?? [];
    if (privileged.length === 0) continue;
    findings.push({
      ruleId: "SUPA-009",
      severity: "critical",
      confidence: "high",
      file: policy.file,
      line: policy.line,
      message: `Policy "${policy.name}" lets a row owner update ${policy.table}, which also stores ${privileged.join(", ")}. Users can edit their own entitlements.`,
    });
  }
  return findings;
}
