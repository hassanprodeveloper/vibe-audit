import Stripe from "https://esm.sh/stripe@17?target=denonext";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const { customer } = await req.json();
  const subs = await stripe.subscriptions.list({ customer, status: "active" });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await supabase.from("profiles").update({ plan: subs.data.length > 0 ? "pro" : "free" }).eq("stripe_customer_id", customer);
  return new Response(JSON.stringify({ subscribed: subs.data.length > 0 }));
});
