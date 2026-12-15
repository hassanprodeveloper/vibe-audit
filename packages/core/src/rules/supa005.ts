import type { Finding } from "../types.js";
import { canExecute, type Schema } from "../sql/schema.js";

export function supa005(schema: Schema): Finding[] {
  const findings: Finding[] = [];
  for (const fn of schema.functions) {
    if (!fn.securityDefiner || fn.searchPathPinned || !schema.exposedSchemas.includes(fn.schema)) continue;
    const signature = `${fn.schema}.${fn.name}(${fn.argTypes.join(", ")})`;
    findings.push({
      ruleId: "SUPA-005",
      severity: canExecute(fn, "anon") || canExecute(fn, "authenticated") ? "high" : "medium",
      confidence: "high",
      file: fn.file,
      line: fn.line,
      message: `SECURITY DEFINER function ${signature} does not pin search_path, so a caller can shadow objects it uses and run code with the owner's privileges.`,
      fix: { type: "sql", code: `alter function ${signature} set search_path = '';` },
    });
  }
  for (const view of schema.views) {
    if (view.securityInvoker || !schema.exposedSchemas.includes(view.schema)) continue;
    const readsRls = view.referencedTables.some((t) => schema.tables.find((x) => `${x.schema}.${x.name}` === t)?.rlsEnabled);
    const readsUnknown = view.referencedTables.some((t) => !schema.tables.some((x) => `${x.schema}.${x.name}` === t));
    if (!readsRls && !readsUnknown) continue;
    findings.push({
      ruleId: "SUPA-005",
      severity: "high",
      confidence: readsRls ? "high" : "medium",
      file: view.file,
      line: view.line,
      message: `View ${view.schema}.${view.name} runs with its owner's privileges and bypasses row level security on the tables it reads; add security_invoker so callers' policies apply.`,
      fix: { type: "sql", code: `alter view ${view.schema}.${view.name} set (security_invoker = true);` },
    });
  }
  return findings;
}
