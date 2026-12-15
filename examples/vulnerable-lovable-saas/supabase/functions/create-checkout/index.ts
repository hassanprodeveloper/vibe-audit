// WARNING: deliberately vulnerable example. Do not deploy.
import Stripe from "npm:stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

// PAY-006: the price comes from the request body.
Deno.serve(async (req) => {
  const { name, priceUsd, credits } = await req.json();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{
      price_data: { currency: "usd", product_data: { name }, unit_amount: priceUsd * 100 },
      quantity: 1,
    }],
    metadata: { credits: String(credits) },
    success_url: "https://example.com/checkout/success",
  });
  return Response.json({ url: session.url });
});
