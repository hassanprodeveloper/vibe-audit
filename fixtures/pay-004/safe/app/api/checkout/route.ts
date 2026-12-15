import Stripe from "stripe";
import { randomUUID } from "node:crypto";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  const { priceId } = await req.json();
  const session = await stripe.checkout.sessions.create(
    { mode: "subscription", line_items: [{ price: priceId, quantity: 1 }], success_url: "https://example.com/ok" },
    { idempotencyKey: randomUUID() },
  );
  const customers = await stripe.customers.list({ limit: 1 }); // reads are not creates
  return Response.json({ url: session.url, n: customers.data.length });
}
