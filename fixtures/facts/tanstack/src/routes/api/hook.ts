import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/hook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = await request.text();
        return new Response(payload, { status: 200 });
      },
    },
  },
});
