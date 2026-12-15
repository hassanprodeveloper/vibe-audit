import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook } from "@/lib/stripe.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // the environment is deployment configuration, not request data
        const env = process.env.PAYMENTS_ENV === "live" ? "live" : "sandbox";
        const event = await verifyWebhook(request, env);
        if (event.type === "customer.subscription.updated") {
          await supabaseAdmin.from("profiles").update({ plan: "pro" }).eq("id", event.data.object.metadata.user_id);
        }
        return Response.json({ received: true });
      },
    },
  },
});
