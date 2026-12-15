import type { Finding } from "../types.js";
import { confidenceFor, hasQuotaBefore, inputBounded, llmCalls, type CodeRule } from "./code-helpers.js";

const FIX = [
  "const { error } = await supabase.rpc(\"reserve_credits\", { p_user_id: user.id, p_amount: 1 });",
  "if (error) return new Response(\"Insufficient credits\", { status: 402 });",
  "const messages = body.messages.slice(-20).map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) }));",
  "// then call the provider with the capped messages and a server-chosen model",
].join("\n");

export const llm003: CodeRule = (facts) =>
  facts.handlers.flatMap((h): Finding[] => {
    const call = llmCalls(h)[0];
    if (!call || hasQuotaBefore(h, call.order)) return [];
    const bounded = inputBounded(h);
    return [
      {
        ruleId: "LLM-003",
        severity: bounded ? "medium" : "high",
        confidence: confidenceFor(h),
        file: h.file,
        line: call.line,
        message: bounded
          ? "LLM route has no per-user quota or credit check before the provider call, so one user can spend unlimited budget."
          : "LLM route has no per-user quota or credit check before the provider call and sends unbounded input (message count and length are not capped), so one user can spend unlimited budget.",
        fix: { type: "ts", code: FIX },
      },
    ];
  });
