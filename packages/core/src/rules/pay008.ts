import { sqlStatements } from "../ast/sqltext.js";
import type { Finding } from "../types.js";
import type { CodeRule } from "./code-helpers.js";

const ENTITLEMENT_TABLE = /profile|subscription|user|customer|plan|account|credit|billing|entitle|wallet/i;
const ENTITLEMENT_POLICY = /subscri|\bplan\b|is_?premium|is_?pro|entitle|\btier\b|\bpaid\b|has_role/i;

/** Only the USING / WITH CHECK expressions count; table and policy names are not enforcement. */
const predicate = (policy: string): string => policy.slice(Math.max(0, policy.search(/\b(using|with\s+check)\b/i)));

export const pay008: CodeRule = (facts) => {
  const policies = sqlStatements(facts.sqlFiles).filter((s) => /^create\s+policy\b/i.test(s.text));
  const out: Finding[] = [];
  for (const file of facts.clientFiles) {
    const gate = file.gates[0];
    if (!gate) continue;
    const paid = file.dbOps.find((o) => o.op === "select" && !ENTITLEMENT_TABLE.test(o.table));
    if (!paid) continue;
    const own = policies.filter((p) => new RegExp(`\\bon\\s+(?:public\\.)?"?${paid.table}"?\\b`, "i").test(p.text));
    if (own.some((p) => ENTITLEMENT_POLICY.test(predicate(p.text)))) continue;
    out.push({
      ruleId: "PAY-008",
      severity: "medium",
      confidence: own.length > 0 ? "medium" : "low",
      file: file.file,
      line: gate.line,
      message: `Paywall check (${gate.text.slice(0, 60)}) runs only in the browser, but ${paid.table} is read directly through the Supabase client${own.length > 0 ? " and its RLS policies do not look at the user's plan" : " (no policy found in the migrations)"}. Anyone can skip the UI and query the table.`,
      fix: {
        type: "sql",
        code: `create policy "Subscribers can read ${paid.table}" on public.${paid.table} for select to authenticated\n  using (exists (select 1 from public.subscriptions s where s.user_id = auth.uid() and s.status = 'active'));`,
      },
    });
  }
  return out;
};
