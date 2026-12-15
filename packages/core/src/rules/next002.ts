import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { callerChecked, confidenceFor, hasUnresolvedAuthHelper, isPublicByDesign, usesServiceRole, type CodeRule } from "./code-helpers.js";

const MIDDLEWARE_FILE = /(^|\/)(src\/)?(middleware|proxy)\.[jt]s$/;
const AUTH_SIGNAL = /getUser|getSession|getClaims|auth\(\)|authMiddleware|clerkMiddleware|withAuth|getToken|jwtVerify|NextResponse\.redirect|redirect\(/;
const PUBLIC_LIST_LINE = /public|allow|skip|exclude|open|unprotected|whitelist/i;

const FIX = [
  "// Middleware is a first gate, not the only one (CVE-2025-29927 showed it can be skipped, and matchers do not cover Server Actions).",
  "const { data: { user } } = await supabase.auth.getUser();",
  "if (!user) return new Response(\"Unauthorized\", { status: 401 }); // Server Action: throw new Error(\"Unauthorized\")",
].join("\n");

/** URL path of a route handler file, for example `app/api/leads/route.ts` becomes `/api/leads`. */
function routePath(file: string): string | undefined {
  const m = /(?:^|\/)app\/(.*?)\/?route\.[jt]s$/.exec(file);
  return m ? `/${(m[1] as string).replace(/\([^/]*\)\/?/g, "")}`.replace(/\/$/, "") || "/" : undefined;
}

/** String literals that the middleware lists as public (lines mentioning public/allow/skip/exclude). */
function allowListed(middlewareText: string): string[] {
  return middlewareText
    .split("\n")
    .filter((l) => PUBLIC_LIST_LINE.test(l))
    .flatMap((l) => [...l.matchAll(/["'`](\/[^"'`]*)["'`]/g)].map((m) => (m[1] as string).replace(/\/:.*$|\/\*.*$/, "")))
    .filter((p) => p.length > 1);
}

const privilegedWork = (h: HandlerFacts): boolean =>
  h.dbOps.some((op) => op.op !== "select") || h.calls.some((c) => c.name === "rpc") || usesServiceRole(h);

export const next002: CodeRule = (facts) => {
  const middleware = facts.handlers.filter((h) => h.kind === "middleware" && MIDDLEWARE_FILE.test(h.file));
  if (!middleware.some((m) => AUTH_SIGNAL.test(m.text))) return [];
  const publicPaths = middleware.flatMap((m) => allowListed(m.text));

  return facts.handlers.flatMap((h): Finding[] => {
    if (h.kind !== "next-route" && h.kind !== "server-action") return [];
    if (!privilegedWork(h) || callerChecked(h) || isPublicByDesign(h)) return [];
    const path = routePath(h.file);
    if (path && publicPaths.some((p) => path === p || path.startsWith(`${p}/`))) return [];
    const what = h.kind === "server-action" ? "Server Action" : `route handler ${h.name}`;
    return [
      {
        ruleId: "NEXT-002",
        severity: "high",
        confidence: hasUnresolvedAuthHelper(h) ? "low" : confidenceFor(h, h.kind === "server-action" ? "high" : "medium"),
        file: h.file,
        line: h.line,
        message: `${what} writes data but never checks the caller. Authentication lives only in middleware, whose matcher does not cover Server Actions and can be bypassed (CVE-2025-29927). Add a session check inside the handler, or list the route as public in the middleware.`,
        fix: { type: "ts", code: FIX },
      },
    ];
  });
};
