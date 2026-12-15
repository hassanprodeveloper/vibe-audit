import type { Finding } from "../types.js";
import type { HandlerFacts } from "../ast/facts.js";
import { GRANT_PRIVILEGED_KEY, confidenceFor, grantSites, isStripeWebhook, type CodeRule } from "./code-helpers.js";

/** Files that Stripe sends the buyer back to after checkout. */
const SUCCESS_FILE = /success|thank-?you|checkout[-_/]?(return|complete|done|confirm)|payment[-_/]?(return|complete|done|confirm)|confirm[-_]?(checkout|payment)/i;

/** Asking Stripe what happened (Lovable's default design) or a verified event both count as confirmation. */
const STRIPE_LOOKUP = /\b(checkout\.sessions|subscriptions|paymentIntents|payment_intents)\.(retrieve|list)$/;

const confirmed = (h: HandlerFacts): boolean => h.calls.some((c) => STRIPE_LOOKUP.test(c.callee)) || isStripeWebhook(h);

const grantLine = (h: HandlerFacts): number | undefined =>
  [
    ...grantSites(h),
    ...h.dbOps.filter((op) => (op.op === "update" || op.op === "upsert") && op.props.some((p) => GRANT_PRIVILEGED_KEY.test(p.key))),
  ].sort((a, b) => a.order - b.order)[0]?.line;

const FIX = [
  "// Do not grant anything from the success page. Show a pending state and let the verified webhook grant.",
  "// Or confirm with Stripe on the server before granting:",
  "const session = await stripe.checkout.sessions.retrieve(sessionId);",
  "if (session.payment_status !== \"paid\" || session.client_reference_id !== user.id) return new Response(\"not paid\", { status: 402 });",
].join("\n");

const MESSAGE =
  "The checkout success URL grants the plan or credits itself. Anyone can open the success URL without paying, so the grant trusts the redirect. Grant from the verified webhook, or confirm the Checkout Session with Stripe on the server first.";

export const pay005: CodeRule = (facts) => {
  const out: Finding[] = [];
  for (const h of facts.handlers.filter((h) => SUCCESS_FILE.test(h.functionName ?? h.file))) {
    const line = grantLine(h);
    if (line === undefined || confirmed(h)) continue;
    out.push({ ruleId: "PAY-005", severity: "medium", confidence: confidenceFor(h, "medium"), file: h.file, line, message: MESSAGE, fix: { type: "ts", code: FIX } });
  }
  for (const file of facts.clientFiles.filter((f) => SUCCESS_FILE.test(f.file))) {
    const grant = file.dbOps.find((op) => (op.op === "update" || op.op === "upsert") && op.props.some((p) => GRANT_PRIVILEGED_KEY.test(p.key)));
    if (!grant) continue;
    out.push({
      ruleId: "PAY-005",
      severity: "medium",
      confidence: "medium",
      file: file.file,
      line: grant.line,
      message: MESSAGE,
      fix: { type: "ts", code: FIX },
    });
  }
  return out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
};
