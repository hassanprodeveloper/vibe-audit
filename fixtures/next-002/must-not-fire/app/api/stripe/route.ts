import Stripe from "stripe";
import { admin } from "@/lib/admin";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  const body = await req.text();
  const event = stripe.webhooks.constructEvent(body, req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  await admin().from("subscriptions").upsert({ id: event.id });
  return Response.json({ received: true });
}
