import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { verifyStripeSignature } = await import("@/lib/stripe.server");
        const secret = process.env.STRIPE_WEBHOOK_SECRET;
        if (!secret) return new Response("webhook secret not configured", { status: 500 });
        const rawBody = await request.text();
        if (!verifyStripeSignature(rawBody, request.headers.get("stripe-signature") ?? "", secret)) {
          return new Response("Invalid signature", { status: 401 });
        }
        const event = JSON.parse(rawBody);
        return Response.json({ received: true, type: event.type });
      },
    },
  },
});
