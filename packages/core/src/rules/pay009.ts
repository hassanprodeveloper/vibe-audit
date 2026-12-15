import type { HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { confidenceFor, isStripeWebhook, rpcName, type CodeRule } from "./code-helpers.js";

const FIX = [
  "try {",
  "  await handleEvent(event); // await the work before responding",
  "} catch (err) {",
  "  console.error(\"webhook handler failed\", event.id, err);",
  "  return new Response(\"handler failed\", { status: 500 }); // Stripe retries on non-2xx",
  "}",
  "return new Response(\"ok\", { status: 200 });",
].join("\n");

const NOISE = /^(console|logger|log)\b|^(then|catch|finally)$/;
const WORK_NAME = /handle|process|fulfil|grant|complete|sync|credit|activate|upgrade/i;

function swallowedWork(h: HandlerFacts): Finding[] {
  return h.tryCatches.flatMap((t): Finding[] => {
    if (t.catchRethrows || (t.catchStatus !== undefined && t.catchStatus >= 400)) return [];
    const worksInTry =
      h.dbOps.some((o) => o.op !== "select" && o.order >= t.tryOrderStart && o.order <= t.tryOrderEnd) ||
      h.calls.some((c) => rpcName(c) !== undefined && c.order >= t.tryOrderStart && c.order <= t.tryOrderEnd) ||
      h.calls.some((c) => c.via === undefined && WORK_NAME.test(c.name) && c.order >= t.tryOrderStart && c.order <= t.tryOrderEnd);
    if (!worksInTry) return [];
    return [
      {
        ruleId: "PAY-009",
        severity: "medium",
        confidence: confidenceFor(h),
        file: h.file,
        line: t.line,
        message:
          "Webhook catches errors from the handler and still answers 2xx. Stripe treats the event as delivered and never retries, so a failed grant is lost silently.",
        fix: { type: "ts", code: FIX },
      },
    ];
  });
}

function afterResponse(h: HandlerFacts): Finding[] {
  const call = h.calls.find(
    (c) => c.floating && c.via === undefined && !NOISE.test(c.callee) && (WORK_NAME.test(c.name) || rpcName(c) !== undefined || /^(insert|update|upsert|delete)$/.test(c.name)),
  );
  if (!call) return [];
  return [
    {
      ruleId: "PAY-009",
      severity: "medium",
      confidence: confidenceFor(h),
      file: h.file,
      line: call.line,
      message: `Webhook starts ${call.name}() without awaiting it, so the response is sent first and failures are never reported to Stripe (fire-and-forget). Lost events are not retried.`,
      fix: { type: "ts", code: FIX },
    },
  ];
}

export const pay009: CodeRule = (facts) =>
  facts.handlers.filter(isStripeWebhook).flatMap((h) => [...swallowedWork(h), ...afterResponse(h)]);
