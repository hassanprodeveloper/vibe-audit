import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

// PAY-006 fix: server-side catalog. The client sends an id, never an amount.
const PACKAGES = {
  starter: { name: "Starter", priceCents: 500, credits: 100 },
  pro: { name: "Pro", priceCents: 2000, credits: 500 },
} as const;

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user } } = await supabase.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { packageId } = await req.json();
  const pack = PACKAGES[packageId as keyof typeof PACKAGES];
  if (!pack) return new Response("Unknown package", { status: 400 });

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    client_reference_id: user.id,
    line_items: [{
      price_data: { currency: "usd", product_data: { name: pack.name }, unit_amount: pack.priceCents },
      quantity: 1,
    }],
    metadata: { credits: String(pack.credits) },
    success_url: "https://example.com/checkout/success",
  }, { idempotencyKey: `checkout:${user.id}:${packageId}:${crypto.randomUUID()}` });
  return Response.json({ url: session.url });
});
