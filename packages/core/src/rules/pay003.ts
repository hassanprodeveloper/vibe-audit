import type { DbOpFact, HandlerFacts } from "../ast/facts.js";
import type { Finding } from "../types.js";
import { confidenceFor, grantSites, isStripeWebhook, rpcName, type CodeRule } from "./code-helpers.js";

const EVENT_KEY =
  /\b(event|evt|stripeEvent|webhookEvent)\??\.id\b|\b(session|checkoutSession|paymentIntent|invoice|charge)\??\.(id|payment_intent)\b|stripe_event_id|\bevent_id\b|idempoten|dedup|\bstripe_(session|payment_intent|invoice|charge|subscription|checkout_session)_id\b|\b(checkout_)?session_id\b|\bpayment_intent_id\b/i;

const opText = (op: DbOpFact): string => [...op.opArgs, ...op.chain.flatMap((l) => l.args)].join(" ");

const UNIQUE_HANDLING = /23505|onConflict|ignoreDuplicates/;

type Dedupe = "none" | "check-then-act" | "safe";

function classify(h: HandlerFacts, grantOrder: number): Dedupe {
  const rpc = h.calls.some((c) => {
    const name = rpcName(c);
    return name !== undefined && (/idempoten/i.test(name) || EVENT_KEY.test(c.args.join(" ")));
  });
  if (rpc) return "safe";
  const inserts = h.dbOps.filter((op) => (op.op === "insert" || op.op === "upsert") && EVENT_KEY.test(opText(op)));
  const reads = h.dbOps.some((op) => op.op !== "insert" && op.op !== "upsert" && EVENT_KEY.test(opText(op)));
  if (inserts.length > 0 && UNIQUE_HANDLING.test(h.text)) return "safe";
  const recordedFirst = inserts.some((op) => op.order <= grantOrder);
  if (inserts.length > 0 && !reads && recordedFirst) return "safe";
  if (inserts.length > 0 || reads) return "check-then-act";
  return "none";
}

const FIX = [
  "// create table stripe_events (id text primary key, type text, received_at timestamptz default now());",
  "const { error: dupError } = await supabase.from(\"stripe_events\").insert({ id: event.id, type: event.type });",
  "if (dupError?.code === \"23505\") return Response.json({ received: true, duplicate: true });",
  "try {",
  "  // ...grant credits here...",
  "} catch (e) {",
  "  await supabase.from(\"stripe_events\").delete().eq(\"id\", event.id); // let Stripe retry",
  "  throw e;",
  "}",
].join("\n");

export const pay003: CodeRule = (facts) =>
  facts.handlers.filter(isStripeWebhook).flatMap((h): Finding[] => {
    const [grant] = grantSites(h);
    if (!grant) return [];
    const dedupe = classify(h, grant.order);
    if (dedupe === "safe") return [];
    const checkThenAct = dedupe === "check-then-act";
    return [
      {
        ruleId: "PAY-003",
        severity: "high",
        confidence: confidenceFor(h, checkThenAct ? "medium" : "high"),
        file: h.file,
        line: grant.line,
        message: checkThenAct
          ? "Webhook looks the event up before granting credits and records it afterwards. Concurrent redeliveries can both pass the check (race), so a replay can still grant twice. Make recording the event the first, unique step."
          : "Webhook grants credits without recording the processed Stripe event. Stripe delivers at least once, so a redelivery grants the credits twice.",
        fix: { type: "ts", code: FIX },
      },
    ];
  });
