import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const PRICES: Record<string, number> = { basic: 500, pro: 1500 };
const PRICE_IDS: Record<string, string> = { basic: "price_basic", pro: "price_pro" };

export async function POST(req: Request) {
  const { plan } = await req.json();
  const intent = await stripe.paymentIntents.create({ amount: PRICES[plan]!, currency: "usd" });
  const session = await stripe.checkout.sessions.create({ mode: "subscription", line_items: [{ price: PRICE_IDS[plan], quantity: 1 }], success_url: "https://example.com/ok" });
  return Response.json({ secret: intent.client_secret, url: session.url });
}
