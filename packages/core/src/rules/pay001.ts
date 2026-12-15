import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { confidenceFor, isStripeWebhook, verification, type CodeRule } from "./code-helpers.js";

function fixFor(h: HandlerFacts): string {
  if (h.kind === "edge-function") {
    return [
      "const stripe = new Stripe(Deno.env.get(\"STRIPE_SECRET_KEY\")!, { httpClient: Stripe.createFetchHttpClient() });",
      "const body = await req.text();",
      "const event = await stripe.webhooks.constructEventAsync(",
      "  body,",
      "  req.headers.get(\"stripe-signature\")!,",
      "  Deno.env.get(\"STRIPE_WEBHOOK_SECRET\")!,",
      "  undefined,",
      "  Stripe.createSubtleCryptoProvider(),",
      ");",
    ].join("\n");
  }
  return [
    "const body = await req.text(); // raw body, before any JSON.parse",
    "const event = stripe.webhooks.constructEvent(",
    "  body,",
    "  req.headers.get(\"stripe-signature\")!,",
    "  process.env.STRIPE_WEBHOOK_SECRET!,",
    ");",
  ].join("\n");
}

export const pay001: CodeRule = (facts) =>
  facts.handlers.filter(isStripeWebhook).flatMap((h): Finding[] => {
    const v = verification(h);
    if (v.kind !== "none") return [];
    const header = h.headerReads.find((r) => r.name === "stripe-signature");
    return [
      {
        ruleId: "PAY-001",
        severity: "critical",
        confidence: confidenceFor(h, v.weakCompare ? "medium" : "high"),
        file: h.file,
        line: header?.line ?? h.line,
        message: v.failOpen
          ? "Stripe webhook verifies the signature only when the webhook secret is set (`if (secret) { verify }`, or a `?? \"\"` fallback). With STRIPE_WEBHOOK_SECRET unset, verification is skipped or runs against an empty key, so anyone can post forged events. Fail closed: return 500 when the secret is missing."
          : header
          ? "Stripe webhook reads the stripe-signature header but never verifies it (no constructEvent/constructEventAsync, no HMAC with a timing-safe compare), so anyone can post forged events."
          : "Stripe webhook handles events without any signature verification, so anyone can post forged events.",
        fix: { type: "ts", code: fixFor(h) },
      },
    ];
  });
