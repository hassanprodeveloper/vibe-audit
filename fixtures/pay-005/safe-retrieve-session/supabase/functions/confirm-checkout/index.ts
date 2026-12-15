import Stripe from "https://esm.sh/stripe@17?target=denonext";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const { session_id } = await req.json();
  const session = await stripe.checkout.sessions.retrieve(session_id);
  if (session.payment_status !== "paid") return new Response("not paid", { status: 402 });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await supabase.rpc("add_credits", { p_user_id: session.client_reference_id, p_amount: 100, p_ref: session.id });
  return new Response(JSON.stringify({ ok: true }));
});
