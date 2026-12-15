import Stripe from "npm:stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

Deno.serve(async (req) => {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  // empty fallback: an unset secret turns the signature check into a check against an empty key
  const event = stripe.webhooks.constructEvent(body, signature!, webhookSecret);
  return new Response(event.type);
});
