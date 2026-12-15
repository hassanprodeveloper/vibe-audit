import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  try {
    if (event.type === "checkout.session.completed") {
      await supabase.rpc("add_credits", { p_user_id: "u", p_amount: 100 });
    }
  } catch (err) {
    console.error("webhook failed", err);
    return NextResponse.json({ error: "handler failed" }, { status: 500 });
  }
  try {
    await fetch("https://hooks.example.com/notify", { method: "POST" });
  } catch {
    // best-effort notification; losing it is fine
  }
  return NextResponse.json({ received: true });
}
