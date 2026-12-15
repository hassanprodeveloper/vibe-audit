import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.STRIPE_WEBHOOK_SECRET; // paste the secret to enable signature verification
        const signature = request.headers.get("stripe-signature") ?? "";
        const rawBody = await request.text();
        if (secret) {
          const [t, v1] = signature.split(",").map((p) => p.split("=")[1] ?? "");
          const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
          const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${rawBody}`));
          const expected = Buffer.from(mac).toString("hex");
          if (expected !== v1) return new Response("Invalid signature", { status: 401 });
        }
        const event = JSON.parse(rawBody);
        return Response.json({ received: true, type: event.type });
      },
    },
  },
});
