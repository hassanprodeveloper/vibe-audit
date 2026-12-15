import type { CodeFacts, DbOpFact, HandlerFacts } from "../ast/facts.js";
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
}

/** Verification primitive: constructEvent(Async), or hand-rolled HMAC with a timing-safe compare. */
export function verification(h: HandlerFacts): Verification {
  if (callNamed(h, /^constructEvent(Async)?$/)) return { kind: "constructEvent", weakCompare: false };
  const hmac = HMAC.test(h.text);
  if (hmac && TIMING_SAFE.test(h.text)) return { kind: "hmac", weakCompare: false };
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
