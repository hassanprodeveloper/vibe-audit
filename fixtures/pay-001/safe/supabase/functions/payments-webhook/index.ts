import { verifyWebhook } from "../_shared/stripe.ts";

Deno.serve(async (req) => {
  const payload = await req.text();
  const header = req.headers.get("stripe-signature") ?? "";
  const valid = await verifyWebhook(payload, header, Deno.env.get("PAYMENTS_WEBHOOK_SECRET")!);
  if (!valid) return new Response("Invalid signature", { status: 400 });
  const event = JSON.parse(payload);
  return new Response(event.type);
});
