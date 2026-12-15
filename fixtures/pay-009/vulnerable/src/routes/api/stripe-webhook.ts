import { createFileRoute } from "@tanstack/react-router";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const Route = createFileRoute("/api/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const event = stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
        const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
        try {
          await admin.from("profiles").update({ plan: "pro" }).eq("id", (event.data.object as any).client_reference_id);
        } catch (e) {
          return new Response(JSON.stringify({ received: true, error: String(e) }), { status: 200 });
        }
        return new Response("ok");
      },
    },
  },
});
