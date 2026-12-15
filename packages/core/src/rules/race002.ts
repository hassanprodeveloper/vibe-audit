import type { Finding } from "../types.js";
import { CREDIT_KEY, confidenceFor, llmCalls, rpcName, type CodeRule } from "./code-helpers.js";

const DEDUCT_RPC = /deduct|consume|spend|debit|use_credit|charge_credit/i;

const FIX = [
  "// Reserve first, call second, refund on failure:",
  "const { error } = await supabase.rpc(\"deduct_credits\", { p_amount: cost }); // atomic, fails when the balance is too low",
  "if (error) return new Response(\"Insufficient credits\", { status: 402 });",
  "try { /* paid LLM call */ } catch (e) { await supabase.rpc(\"refund_credits\", { p_amount: cost }); throw e; }",
].join("\n");

export const race002: CodeRule = (facts) =>
  facts.handlers.filter((h) => h.kind !== "middleware").flatMap((h): Finding[] => {
    const [call] = llmCalls(h);
    if (!call) return [];
    const deductions = [
      ...h.calls.filter((c) => DEDUCT_RPC.test(rpcName(c) ?? "")).map((c) => ({ order: c.order, line: c.line })),
      ...h.dbOps.filter((o) => o.op === "update" && o.props.some((p) => CREDIT_KEY.test(p.key) && /-|decrement/i.test(p.text))).map((o) => ({ order: o.order, line: o.line })),
    ];
    if (deductions.length === 0 || deductions.some((d) => d.order < call.order)) return [];
    const late = deductions[0]!;
    return [
      {
        ruleId: "RACE-002",
        severity: "low",
        confidence: confidenceFor(h, "medium"),
        file: h.file,
        line: late.line,
        message: "Credits are deducted after the paid LLM call, so a request that fails, times out or is aborted after the provider call still costs you money and is never charged. Deduct (or reserve) first and refund on failure.",
        fix: { type: "ts", code: FIX },
      },
    ];
  });
