import { DEFAULT_VERIFY_JWT } from "../ast/discover.js";
import type { Confidence, Finding, Severity } from "../types.js";
import { callerChecked, confidenceFor, effectiveVerifyJwt, hasRateLimit, hasUnresolvedAuthHelper, llmCalls, type CodeRule } from "./code-helpers.js";

const FIX = [
  "const token = req.headers.get(\"Authorization\")?.replace(\"Bearer \", \"\") ?? \"\";",
  "const { data: { user }, error } = await supabase.auth.getUser(token);",
  "if (error || !user) return new Response(\"Unauthorized\", { status: 401 });",
  "// then pin the model and system prompt server-side and cap the input before calling the provider",
].join("\n");

const FORWARDED = new Set(["messages", "model", "system", "prompt"]);

export const llm001: CodeRule = (facts) =>
  facts.handlers.flatMap((h): Finding[] => {
    const calls = llmCalls(h);
    const call = calls[0];
    if (!call || callerChecked(h)) return [];
    const platformJwtOnly = h.kind === "edge-function" && effectiveVerifyJwt(facts, h, DEFAULT_VERIFY_JWT);
    const limited = hasRateLimit(h);
    const forwarded = [...new Set(h.bodyFields.map((f) => f.name).filter((n) => FORWARDED.has(n)))];

    let severity: Severity = limited ? "medium" : platformJwtOnly ? "high" : "critical";
    let confidence: Confidence = limited ? "medium" : confidenceFor(h);
    if (platformJwtOnly || hasUnresolvedAuthHelper(h)) confidence = "low";
    if (h.unresolved.length > 0) confidence = "low";
    if (platformJwtOnly && limited) severity = "medium";

    const parts = [
      "Handler calls an LLM provider without authenticating the caller, so anyone can spend your provider budget.",
    ];
    if (forwarded.length > 0) parts.push(`It forwards arbitrary ${forwarded.join(", ")} from the request body, making it an open proxy.`);
    if (platformJwtOnly) parts.push("Only the platform JWT check applies, and the anon key is itself a valid JWT, so it does not identify a signed-in user.");
    if (limited) parts.push("A rate limiter exists, which bounds the abuse but does not identify callers or cap spend.");

    return [
      {
        ruleId: "LLM-001",
        severity,
        confidence,
        file: h.file,
        line: call.line,
        message: parts.join(" "),
        fix: { type: "ts", code: FIX },
      },
    ];
  });
