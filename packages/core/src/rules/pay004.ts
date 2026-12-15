import type { Finding } from "../types.js";
import { confidenceFor, type CodeRule } from "./code-helpers.js";

const STRIPE_CREATE = /\b(checkout\.sessions|paymentIntents|customers|subscriptions|charges|invoices|refunds|transfers|payouts|setupIntents|paymentLinks)\.create$/;

const FIX = [
  "await stripe.checkout.sessions.create(params, { idempotencyKey: `checkout:${user.id}:${cartId}` });",
  "// derive the key from the business action, not a fresh random value, so a retry reuses it",
].join("\n");

export const pay004: CodeRule = (facts) =>
  facts.handlers
    .filter((h) => h.kind !== "middleware")
    .flatMap((h) =>
      h.calls
        .filter((c) => STRIPE_CREATE.test(c.callee) && !c.args.some((a) => /idempotencyKey/.test(a)))
        .map((c): Finding => ({
          ruleId: "PAY-004",
          severity: "low",
          confidence: confidenceFor(h, "medium"),
          file: c.file,
          line: c.line,
          message: `${c.callee.replace(/^.*?(\w+\.\w+\.create)$/, "$1")} is called without an idempotencyKey, so a retried request can create the object twice.`,
          fix: { type: "ts", code: FIX },
        })),
    );
