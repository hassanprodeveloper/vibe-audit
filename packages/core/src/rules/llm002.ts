import type { Finding, Severity } from "../types.js";
import { confidenceFor, hasAuth, hasQuotaBefore, hasRateLimit, llmCalls, type CodeRule } from "./code-helpers.js";

const FIX = [
  "import { Ratelimit } from \"@upstash/ratelimit\";",
  "import { Redis } from \"@upstash/redis\";",
  "",
  "const limiter = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(10, \"1 m\") });",
  "const { success } = await limiter.limit(user?.id ?? req.headers.get(\"x-forwarded-for\") ?? \"anon\");",
  "if (!success) return new Response(\"Too many requests\", { status: 429 });",
].join("\n");

export const llm002: CodeRule = (facts) =>
  facts.handlers.flatMap((h): Finding[] => {
    const call = llmCalls(h)[0];
    if (!call || hasRateLimit(h)) return [];
    const authenticated = hasAuth(h);
    const gated = hasQuotaBefore(h, call.order);
    // Severity model: anonymous routes are the cheapest to abuse; credit-gated routes are throttled by cost.
    const severity: Severity = !authenticated ? "high" : gated ? "low" : "medium";
    return [
      {
        ruleId: "LLM-002",
        severity,
        confidence: confidenceFor(h),
        file: h.file,
        line: call.line,
        message: `LLM route has no rate limit (${authenticated ? (gated ? "authenticated and credit-gated" : "authenticated") : "anonymous"}), so a single caller can burn your provider budget with a burst of requests.`,
        fix: { type: "ts", code: FIX },
      },
    ];
  });
