import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// PAY-002: the body is parsed (and re-serialized) before verification, so the raw bytes are lost.
export async function POST(req: Request) {
  const payload = await req.json();
  const event = stripe.webhooks.constructEvent(JSON.stringify(payload), req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
  return Response.json({ type: event.type });
}
