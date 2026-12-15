import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  const session = event.data.object as Stripe.Checkout.Session;
  await supabase.from("processed_sessions").upsert({ session_id: session.id }, { onConflict: "session_id", ignoreDuplicates: true });
  await supabase.rpc("grant_credits", { p_user_id: session.client_reference_id, p_amount: 10 });
  return new Response("ok");
}
