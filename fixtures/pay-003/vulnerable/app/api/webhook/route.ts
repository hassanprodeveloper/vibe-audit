import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const uid = session.client_reference_id!;
    const { data: existing } = await supabase.from("user_credits").select("credits_balance").eq("user_id", uid).single();
    await supabase.from("user_credits").update({ credits_balance: existing!.credits_balance + 100 }).eq("user_id", uid);
  }
  return new Response("ok");
}
