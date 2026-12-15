import Stripe from "npm:stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const { cartItems, billingPeriod = "monthly" } = await req.json();
  const isAnnual = billingPeriod === "annual";
  const lineItems = cartItems.map((item: any) => {
    const basePrice = item.priceMonthly || 99;
    const unitAmount = isAnnual ? basePrice * 10 * 100 : basePrice * 100;
    return { price_data: { currency: "usd", product_data: { name: item.name }, unit_amount: unitAmount }, quantity: item.quantity || 1 };
  });
  const session = await stripe.checkout.sessions.create({ mode: "payment", line_items: lineItems, success_url: "https://example.com/ok" });
  return Response.json({ url: session.url });
});
