import type { CodeFacts, HandlerFacts } from "../ast/facts.js";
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
