import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature")!, Deno.env.get("STRIPE_WEBHOOK_SECRET")!);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const session = event.data.object as Stripe.Checkout.Session;
  // unique index on credit_ledger.stripe_event_id makes the insert the dedupe
  const { error } = await supabase.from("credit_ledger").insert({ user_id: session.client_reference_id, delta: 500, stripe_event_id: event.id });
  if (error) return new Response("duplicate or failed", { status: 200 });
  return new Response("ok");
});
