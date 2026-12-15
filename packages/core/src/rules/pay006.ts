import type { Finding } from "../types.js";
import { confidenceFor, type CodeRule } from "./code-helpers.js";

const STRIPE_CREATE = /\b(sessions|paymentIntents|prices|subscriptions|invoiceItems|paymentLinks)\.create$/;
const AMOUNT_KEY = /^(amount|unit_amount|unit_amount_decimal|credits?|credit_?amount)$/i;

const FIX = [
  "// server-side catalog: the client sends only an id, never an amount",
  "const PACKAGES = { starter: { priceCents: 500, credits: 100 } } as const;",
  "const pack = PACKAGES[body.packageId as keyof typeof PACKAGES];",
  "if (!pack) return new Response(\"Unknown package\", { status: 400 });",
  "// ...create the session with unit_amount: pack.priceCents and metadata: { credits: String(pack.credits) }",
].join("\n");

export const pay006: CodeRule = (facts) =>
  facts.handlers.flatMap((h): Finding[] => {
    if (h.kind === "middleware") return [];
    const stripeCall = h.calls.find((c) => c.via === undefined && STRIPE_CREATE.test(c.callee));
    if (!stripeCall) return [];
    const prop = h.moneyProps.find((p) => p.fromBody && AMOUNT_KEY.test(p.key));
    if (!prop) return [];
    return [
      {
        ruleId: "PAY-006",
        severity: "critical",
        confidence: confidenceFor(h),
        file: h.file,
        line: prop.line,
        message: `"${prop.key}" sent to Stripe comes from the request body (${prop.text.slice(0, 60)}), so the client chooses what it pays or how many credits it receives. Price it from a server catalog or a Stripe price lookup.`,
        fix: { type: "ts", code: FIX },
      },
    ];
  });
