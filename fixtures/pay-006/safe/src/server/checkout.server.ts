import { createServerFn } from "@tanstack/react-start";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const CREDITS_BY_PLAN: Record<string, number> = { small: 100, large: 1000 };

export const buyCredits = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const { plan } = data as { plan: string };
  const price = await stripe.prices.retrieve(`price_${plan}`);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{ price: price.id, quantity: 1 }],
    metadata: { credits: String(CREDITS_BY_PLAN[plan]) },
    success_url: "https://example.com/ok",
  });
  return session.url;
});
