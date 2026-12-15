import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/api/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const sig = request.headers.get("stripe-signature");
        if (!sig) return new Response("missing", { status: 400 });
        const event = JSON.parse(await request.text());
        const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
        if (event.type === "checkout.session.completed") {
          await admin.from("profiles").update({ plan: "pro" }).eq("id", event.data.object.client_reference_id);
        }
        return new Response("ok");
      },
    },
  },
});
