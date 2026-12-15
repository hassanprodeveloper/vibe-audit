import type { Finding } from "../types.js";
import { confidenceFor, isStripeWebhook, type CodeRule } from "./code-helpers.js";

const FIX = [
  "const raw = await req.text(); // the exact bytes Stripe signed",
  "const event = stripe.webhooks.constructEvent(raw, req.headers.get(\"stripe-signature\")!, process.env.STRIPE_WEBHOOK_SECRET!);",
  "// parse or use event.data only after verification",
].join("\n");

export const pay002: CodeRule = (facts) =>
  facts.handlers.filter(isStripeWebhook).flatMap((h): Finding[] => {
    const verify = h.calls.find((c) => /^constructEvent(Async)?$/.test(c.name));
    if (!verify) return [];
    const parse = h.calls.find((c) => c.order < verify.order && (/(^|\.)(req|request|r)\.json$/.test(c.callee) || c.callee === "JSON.parse"));
    if (!parse) return [];
    return [
      {
        ruleId: "PAY-002",
        severity: "low",
        confidence: confidenceFor(h),
        file: parse.file,
        line: parse.line,
        message: "The webhook body is parsed as JSON before the signature is verified. Re-serialising a parsed body changes the bytes Stripe signed, so verification fails (closed) and valid events are rejected. Read the raw text first.",
        fix: { type: "ts", code: FIX },
      },
    ];
  });
