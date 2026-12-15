import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { confidenceFor, usesServiceRole, type CodeRule } from "./code-helpers.js";

const USER_FIELD = /^(user_?id|uid|buyer_?id|owner_?id|account_?id|profile_?id)$/i;
const USER_TEXT = /user_?id|\buid\b|buyer|owner|account_?id|profile_?id/i;

const FIX = [
  "const { data: { user } } = await supabase.auth.getUser(token);",
  "if (!user) return new Response(\"Unauthorized\", { status: 401 });",
  "const userId = user.id; // never read the user id from the request body",
].join("\n");

function compared(h: HandlerFacts, field: string): boolean {
  const f = field.replace(/[$]/g, "\\$&");
  return new RegExp(`\\b${f}\\b\\s*[!=]==?\\s*[\\w.?]+\\.id\\b|[\\w.?]+\\.id\\s*[!=]==?\\s*\\b${f}\\b`).test(h.text);
}

function usedInQuery(h: HandlerFacts): boolean {
  return h.calls.some(
    (c) =>
      c.props.some((p) => p.fromBody && USER_TEXT.test(p.key)) ||
      (["eq", "match", "filter", "rpc", "in"].includes(c.name) && c.argsFromBody.some(Boolean) && USER_TEXT.test(c.args.join(" "))),
  );
}

export const supa007: CodeRule = (facts) =>
  facts.handlers.flatMap((h): Finding[] => {
    if (h.kind === "middleware" || !usesServiceRole(h)) return [];
    const field = h.bodyFields.find((f) => USER_FIELD.test(f.name));
    if (!field || compared(h, field.name) || !usedInQuery(h)) return [];
    return [
      {
        ruleId: "SUPA-007",
        severity: "high",
        confidence: confidenceFor(h),
        file: h.file,
        line: field.line,
        message: `The request body supplies "${field.name}" and the handler uses it with a service-role client, which bypasses RLS. Any caller can act as any user.`,
        fix: { type: "ts", code: FIX },
      },
    ];
  });
