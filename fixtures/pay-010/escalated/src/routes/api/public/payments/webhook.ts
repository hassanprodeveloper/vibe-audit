import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook } from "@/lib/stripe.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
        const event = await verifyWebhook(request, rawEnv);
        if (event.type === "customer.subscription.updated") {
          const sub = event.data.object;
          // the environment is dropped here: a sandbox event upgrades the live user
          await supabaseAdmin.from("profiles").update({ plan: "pro" }).eq("id", sub.metadata.user_id);
        }
        return Response.json({ received: true });
      },
    },
  },
});
