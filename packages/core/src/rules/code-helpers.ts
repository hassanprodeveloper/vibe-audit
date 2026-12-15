import type { CallFact, CodeFacts, DbOpFact, HandlerFacts } from "../ast/facts.js";
import type { Confidence, Finding } from "../types.js";

/** A rule that works from code facts (handlers, calls, ordering). */
export type CodeRule = (facts: CodeFacts) => Finding[];

/** Unresolved local imports lower confidence; they never silently drop a finding. */
export function confidenceFor(h: HandlerFacts, base: Confidence = "high"): Confidence {
  return h.unresolved.length > 0 ? "low" : base;
}

const STRIPE_EVENT_TYPE = /^(checkout\.session\.|invoice\.|customer\.subscription\.|payment_intent\.|charge\.)/;

/** Webhook discovery by what the code does, not by directory or secret names (Lovable uses `payments-webhook`). */
export function isStripeWebhook(h: HandlerFacts): boolean {
  if (h.kind === "middleware" || h.kind === "server-action") return false;
  return (
    h.headerReads.some((r) => r.name === "stripe-signature") ||
    h.strings.some((s) => s.toLowerCase() === "stripe-signature" || STRIPE_EVENT_TYPE.test(s)) ||
    h.calls.some((c) => c.name === "constructEvent" || c.name === "constructEventAsync")
  );
}

const callNamed = (h: HandlerFacts, re: RegExp): boolean => h.calls.some((c) => re.test(c.name));

const HMAC = /createHmac|subtle\.sign|subtle\.verify|name:\s*["']HMAC["']|HMAC/;
const TIMING_SAFE = /timingSafeEqual|subtle\.verify|constantTime|timingSafe|safeEqual|secureCompare|\|=\s*[^;\n]*\^/;

export interface Verification {
  kind: "constructEvent" | "hmac" | "none";
  /** True when an HMAC is computed but compared without a timing-safe primitive. */
  weakCompare: boolean;
  /** True when a primitive exists but only runs when the webhook secret is set (`if (secret) { verify }`, `secret ?? ""`). */
  failOpen?: boolean;
}

const WEBHOOK_SECRET_ENV = /WEBHOOK_?SECRET|WHSEC|SIGNING_?SECRET/i;
const ENV_READ = String.raw`(?:process\.env\.(\w+)|process\.env\[["'](\w+)["']\]|Deno\.env\.get\(\s*["'](\w+)["']\s*\)|import\.meta\.env\.(\w+))`;

/**
 * Webhook secret read from the environment that is not rejected when unset: either used as a guard
 * (`if (secret) { verify }`, no `if (!secret) return`) or defaulted to an empty string (`?? ""`).
 */
export function failOpenSecret(text: string): boolean {
  const names = new Set<string>();
  const direct: string[] = [];
  for (const m of text.matchAll(new RegExp(String.raw`(?:const|let|var)\s+(\w+)\s*=\s*${ENV_READ}\s*(?:(\?\?|\|\|)\s*(["'\x60])\7)?`, "g"))) {
    const env = m[2] ?? m[3] ?? m[4] ?? m[5];
    if (!env || !WEBHOOK_SECRET_ENV.test(env)) continue;
    const name = m[1] as string;
    names.add(name);
    const closed = new RegExp(String.raw`if\s*\(\s*!\s*${name}\b|${name}\s*\?\?\s*(?:throw|\(\s*\(\)\s*=>\s*\{\s*throw)|\|\|\s*(?:throw|\()`).test(text);
    if (m[6] !== undefined && !closed) return true;
    if (closed) names.delete(name);
  }
  for (const m of text.matchAll(new RegExp(String.raw`if\s*\(\s*${ENV_READ}\s*\)`, "g"))) {
    const env = m[1] ?? m[2] ?? m[3] ?? m[4];
    if (env && WEBHOOK_SECRET_ENV.test(env)) direct.push(env);
  }
  if (direct.length > 0) return true;
  for (const name of names) {
    if (new RegExp(String.raw`if\s*\(\s*${name}\s*(?:&&[^)]*)?\)|\b${name}\s*\?\s*[^:]+:`).test(text)) return true;
  }
  return false;
}

/** Verification primitive: constructEvent(Async), or hand-rolled HMAC with a timing-safe compare. A fail-open guard voids it. */
export function verification(h: HandlerFacts): Verification {
  const hmac = HMAC.test(h.text);
  const primitive: Verification["kind"] = callNamed(h, /^constructEvent(Async)?$/) ? "constructEvent" : hmac && TIMING_SAFE.test(h.text) ? "hmac" : "none";
  if ((primitive !== "none" || hmac) && failOpenSecret(h.text)) return { kind: "none", weakCompare: false, failOpen: true };
  if (primitive !== "none") return { kind: primitive, weakCompare: false };
  return { kind: "none", weakCompare: hmac };
}

export const GRANT_PRIVILEGED_KEY = /^(credits?|credit_?balance|credits?_?(balance|left|remaining|cents)|balance|tokens?|quota|coins?|points|plan|tier|role|is_?pro|is_?premium|subscription(_?status)?)$/i;

export const CREDIT_KEY = /credit|balance|token|quota|coins?|points/i;
export const LEDGER_TABLE = /ledger|credit_?(transactions?|grants?|history|log)|wallet_?transactions?/i;
const GRANT_RPC = /(add|grant|credit|refill|top_?up|increment|award|fulfil)/i;
const NOT_GRANT_RPC = /(deduct|spend|consume|refund|use_|check|get_|reserve)/i;

export const rpcName = (c: { name: string; args: string[] }): string | undefined => {
  if (c.name !== "rpc") return undefined;
  return /^["'`]([^"'`]+)["'`]$/.exec(c.args[0] ?? "")?.[1];
};

const escape = (s: string): string => s.replace(/[$]/g, "\\$&");

/** True when a write adds to a credit-like column (arithmetic, or built from a previously read row). */
export function isAdditiveCreditWrite(h: HandlerFacts, op: DbOpFact): boolean {
  if (op.op !== "update" && op.op !== "upsert") return false;
  const readNames = h.dbOps.filter((o) => o.op === "select" && o.order < op.order).flatMap((o) => o.resultNames);
  return op.props.some(
    (p) =>
      CREDIT_KEY.test(p.key) &&
      (/[+]/.test(p.text) || /increment/i.test(p.text) || readNames.some((n) => new RegExp(`\\b${escape(n)}\\b`).test(p.text))),
  );
}

/** A path that adds entitlement: additive credit write, credit-granting RPC, or ledger insert. */
export function grantSites(h: HandlerFacts): { line: number; order: number }[] {
  const sites: { line: number; order: number }[] = [];
  for (const op of h.dbOps) {
    if (isAdditiveCreditWrite(h, op) || (op.op === "insert" && LEDGER_TABLE.test(op.table))) sites.push({ line: op.line, order: op.order });
  }
  for (const c of h.calls) {
    const name = rpcName(c);
    if (name && GRANT_RPC.test(name) && !NOT_GRANT_RPC.test(name)) sites.push({ line: c.line, order: c.order });
  }
  return sites.sort((a, b) => a.order - b.order);
}

// ---------------------------------------------------------------------------------------------
// authentication and privilege

const AUTH_CALL = /^(getUser|getClaims|getSession|getServerSession|currentUser|jwtVerify|verifyIdToken|verifyToken)$/;
const AUTH_LIKE_NAME = /auth|session|guard|protect|require|verify|admin|permission/i;

/** Calls (including one-hop helper bodies) that authenticate the caller. */
export function hasAuth(h: HandlerFacts): boolean {
  return h.calls.some(
    (c) =>
      AUTH_CALL.test(c.name) ||
      (c.callee === "auth" && c.importedFrom !== undefined) ||
      (c.name === "verify" && /jwt|jose/i.test(c.importedFrom ?? "")),
  );
}

/** An imported helper we could not resolve whose name looks like auth: the handler may authenticate. */
export function hasUnresolvedAuthHelper(h: HandlerFacts): boolean {
  return h.unresolved.some((u) => AUTH_LIKE_NAME.test(u.split(" from ")[0] ?? ""));
}

const SECRET_ENV = /SECRET|TOKEN/i;
const NOT_SHARED_SECRET = /SERVICE_?(ROLE|KEY)|ANON|API_KEY|STRIPE|SUPABASE_/i;

/** A cron/admin style check: a request header compared against a server-side secret. */
export function hasSharedSecret(h: HandlerFacts): boolean {
  const header = h.headerReads.some((r) => r.name !== "stripe-signature");
  return header && h.envReads.some((e) => SECRET_ENV.test(e.name) && !NOT_SHARED_SECRET.test(e.name));
}

export function usesServiceRole(h: HandlerFacts): boolean {
  return h.envReads.some((e) => /SERVICE_?(ROLE|KEY)/i.test(e.name)) || h.strings.some((s) => s === "service_role");
}

const PUBLIC_NAME = /newsletter|subscribe|unsubscribe|waitlist|contact|health|ping|share-meta|public|visitor|analytics|track|feedback|lead/i;
const PUBLIC_TABLE = /^(newsletter|subscribers?|waitlist|leads?|contact|analytics|feedback|page_?views?|visitors?)/i;

/** Public by design: form-style functions that only append to a public-facing table. */
export function isPublicByDesign(h: HandlerFacts): boolean {
  const name = h.functionName ?? h.file;
  if (PUBLIC_NAME.test(name)) return true;
  const writes = h.dbOps.filter((o) => o.op !== "select");
  const rpcs = h.calls.some((c) => rpcName(c) !== undefined);
  return writes.length > 0 && !rpcs && writes.every((o) => PUBLIC_TABLE.test(o.table));
}

export const effectiveVerifyJwt = (facts: CodeFacts, h: HandlerFacts, fallback: boolean): boolean =>
  (h.functionName ? facts.verifyJwt[h.functionName] : undefined) ?? fallback;

/** Whether the caller is checked in code: auth call, signature, shared secret. */
export function callerChecked(h: HandlerFacts): boolean {
  return hasAuth(h) || hasSharedSecret(h) || verification(h).kind !== "none";
}

// ---------------------------------------------------------------------------------------------
// LLM provider calls, rate limits and quotas

const LLM_HOSTS =
  /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|openrouter\.ai|api\.groq\.com|ai\.gateway\.lovable\.dev|api\.mistral\.ai|api\.together\.xyz|api\.deepseek\.com|api\.x\.ai|api\.cohere\.(ai|com)|api\.perplexity\.ai|api\.fireworks\.ai/;
const LLM_SDK_IMPORT = /^(openai|npm:openai|@anthropic-ai\/sdk|npm:@anthropic-ai\/sdk|@google\/generative-ai|@google\/genai|groq-sdk|@mistralai\/mistralai|ai|@ai-sdk\/.+|@openrouter\/.+|cohere-ai)(@.*)?$/;

/** Calls that reach an LLM provider (fetch to a provider host, provider SDK, or AI SDK helpers). */
export function llmCalls(h: HandlerFacts): CallFact[] {
  const sdkImported = h.imports.some((i) => LLM_SDK_IMPORT.test(i));
  const hostInFile = h.strings.some((s) => LLM_HOSTS.test(s));
  return h.calls.filter((c) => {
    if (c.name === "fetch") return LLM_HOSTS.test(c.args[0] ?? "") || (hostInFile && !/^["'`]/.test(c.args[0] ?? ""));
    if (/(^|\.)chat\.completions\.(create|stream)$/.test(c.callee)) return true;
    if (/\.(responses|completions)\.create$/.test(c.callee)) return sdkImported;
    if (/\.messages\.(create|stream)$/.test(c.callee)) return sdkImported && /anthropic|claude/i.test(h.imports.join(" ") + c.callee);
    if (/\.generateContent(Stream)?$/.test(c.callee)) return sdkImported;
    if (/^(generateText|streamText|generateObject|streamObject)$/.test(c.name)) return /^(ai|@ai-sdk)/.test(c.importedFrom ?? "") || sdkImported;
    return false;
  });
}

const RATE_LIMIT = /rate_?limit|ratelimit|limiter|throttle/i;

export function hasRateLimit(h: HandlerFacts): boolean {
  return (
    h.imports.some((i) => RATE_LIMIT.test(i) || /@vercel\/firewall/.test(i)) ||
    h.calls.some((c) => RATE_LIMIT.test(c.callee) || (rpcName(c) !== undefined && RATE_LIMIT.test(rpcName(c)!)))
  );
}

const QUOTA = /credit|quota|budget|usage|reserve|deduct|consume|spend|debit|balance|entitle/i;
export const QUOTA_TABLE_RE = /credit|usage|quota|balance|wallet|customers?$/i;
const QUOTA_TABLE = /credit|usage|quota|balance|wallet/i;

/** Per-user quota or credit check that happens before the provider call. */
export function hasQuotaBefore(h: HandlerFacts, beforeOrder: number): boolean {
  return (
    h.calls.some((c) => c.order < beforeOrder && !/^console/.test(c.callee) && QUOTA.test(rpcName(c) ?? c.name)) ||
    h.dbOps.some((o) => o.order < beforeOrder && QUOTA_TABLE.test(o.table))
  );
}

const INPUT_BOUND = /\.slice\(\s*-?\d+|\.substring\(|\.length\s*(>|>=|<|<=)\s*[\w.]+|\.max\(\s*\d+|\bMAX_[A-Z_]+\b|truncate|\.slice\(\s*0\s*,/;

export function inputBounded(h: HandlerFacts): boolean {
  return INPUT_BOUND.test(h.text);
}
