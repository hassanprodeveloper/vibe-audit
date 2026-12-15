import { DEFAULT_VERIFY_JWT } from "../ast/discover.js";
import type { Finding } from "../types.js";
import { callerChecked, confidenceFor, effectiveVerifyJwt, hasUnresolvedAuthHelper, isPublicByDesign, rpcName, usesServiceRole, type CodeRule } from "./code-helpers.js";

const FIX = [
  "const token = req.headers.get(\"Authorization\")?.replace(\"Bearer \", \"\") ?? \"\";",
  "const { data: { user }, error } = await supabase.auth.getUser(token);",
  "if (error || !user) return new Response(\"Unauthorized\", { status: 401 });",
  "// then scope every query to user.id; never trust an id from the request body",
].join("\n");

export const edge001: CodeRule = (facts) =>
  facts.handlers
    .filter((h) => h.kind === "edge-function")
    .flatMap((h): Finding[] => {
      if (effectiveVerifyJwt(facts, h, DEFAULT_VERIFY_JWT)) return [];
      if (callerChecked(h) || isPublicByDesign(h)) return [];
      const privileged = usesServiceRole(h) || h.calls.some((c) => {
        const rpc = rpcName(c);
        return rpc !== undefined && !/rate_?limit|^(get|is|has|check)_/i.test(rpc);
      }) || h.dbOps.some((o) => o.op !== "select");
      if (!privileged) return [];
      return [
        {
          ruleId: "EDGE-001",
          severity: "high",
          confidence: hasUnresolvedAuthHelper(h) ? "low" : confidenceFor(h),
          file: h.file,
          line: h.line,
          message: `Edge Function "${h.functionName}" sets verify_jwt = false and does privileged work without checking the caller (no auth.getUser/getClaims, signature or shared secret). Note that the anon key is itself a valid JWT, so even verify_jwt = true would not prove a signed-in user; authenticate inside the function.`,
          fix: { type: "ts", code: FIX },
        },
      ];
    });
