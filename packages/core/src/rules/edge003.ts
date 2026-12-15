import type { Finding } from "../types.js";
import { callerChecked, confidenceFor, hasUnresolvedAuthHelper, isPublicByDesign, usesServiceRole, type CodeRule } from "./code-helpers.js";

const FIX = [
  "const { data: { user }, error } = await supabase.auth.getUser(token); // or auth.getClaims(token)",
  "if (error || !user) return new Response(\"Unauthorized\", { status: 401 });",
  "// use user.id for every query; keep the service-role client for work RLS cannot express",
].join("\n");

export const edge003: CodeRule = (facts) =>
  facts.handlers
    .filter((h) => h.kind !== "middleware")
    .flatMap((h): Finding[] => {
      if (!usesServiceRole(h) || callerChecked(h) || isPublicByDesign(h)) return [];
      return [
        {
          ruleId: "EDGE-003",
          severity: "high",
          confidence: hasUnresolvedAuthHelper(h) ? "low" : confidenceFor(h),
          file: h.file,
          line: h.line,
          message:
            "Handler uses a service-role client (which bypasses RLS) but never calls auth.getUser()/auth.getClaims() or any helper that does, so any caller can act with full database access.",
          fix: { type: "ts", code: FIX },
        },
      ];
    });
