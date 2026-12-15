import Stripe from "npm:stripe@14";
import { handleWebhookEvent } from "../_shared/handle.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature")!, Deno.env.get("STRIPE_WEBHOOK_SECRET")!);
  handleWebhookEvent(event).catch((e) => console.error(e));
  return new Response(JSON.stringify({ received: true }), { status: 200 });
});
