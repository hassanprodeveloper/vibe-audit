import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  const { error: dupError } = await supabase.from("stripe_webhook_events").insert({ id: event.id, type: event.type });
  if (dupError?.code === "23505") return Response.json({ received: true, duplicate: true });
  if (event.type === "checkout.session.completed") {
    const { data: row } = await supabase.from("user_credits").select("credits_balance").eq("user_id", "u").single();
    await supabase.from("user_credits").update({ credits_balance: row!.credits_balance + 100 }).eq("user_id", "u");
  }
  return new Response("ok");
}
