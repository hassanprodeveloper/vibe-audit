import { createFileRoute } from "@tanstack/react-router";
import { grant } from "@/lib/grants.server";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env") ?? "sandbox";
        const { verifyWebhook } = await import("@/lib/stripe.server");
        const event = await verifyWebhook(request, rawEnv);
        const s = event.data.object;
        if (event.type === "checkout.session.completed" && s.payment_status !== "unpaid") await grant(s, rawEnv);
        return Response.json({ received: true });
      },
    },
  },
});
