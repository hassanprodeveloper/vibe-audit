import Stripe from "npm:stripe@14";
import { getPackageById } from "../_shared/catalog.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const { package_id } = await req.json();
  const product = getPackageById(package_id);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{ price_data: { currency: "usd", product_data: { name: product.name }, unit_amount: product.usd_price * 100 }, quantity: 1 }],
    success_url: "https://example.com/ok",
  });
  return Response.json({ url: session.url });
});
