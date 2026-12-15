import { createServerFn } from "@tanstack/react-start";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const buyCredits = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const { credits } = data as { credits: number };
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{ price_data: { currency: "usd", product_data: { name: "Credits" }, unit_amount: 100 }, quantity: 1 }],
    metadata: { credits: String(credits) },
    success_url: "https://example.com/ok",
  });
  return session.url;
});
