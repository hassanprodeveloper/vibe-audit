import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  const uid = (event.data.object as any).client_reference_id as string;
  const { data: existing } = await supabase.from("user_credits").select("credits_balance").eq("user_id", uid).single();
  const creditsToAdd = 100;
  await supabase.from("user_credits").update({ credits_balance: existing!.credits_balance + creditsToAdd }).eq("user_id", uid);
  return new Response("ok");
}
