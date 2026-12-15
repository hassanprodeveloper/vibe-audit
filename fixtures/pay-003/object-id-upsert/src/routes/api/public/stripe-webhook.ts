import { createFileRoute } from "@tanstack/react-router";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const event = stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);
        if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.created") {
          const sub = event.data.object as Stripe.Subscription;
          // state sync keyed on the Stripe object id: replaying the event writes the same row
          await supabaseAdmin.from("subscriptions").upsert(
            { stripe_subscription_id: sub.id, user_id: sub.metadata.user_id, status: sub.status, credits_included: 500 },
            { onConflict: "stripe_subscription_id" },
          );
        }
        return Response.json({ received: true });
      },
    },
  },
});
