const key = Deno.env.get("STRIPE_SECRET_KEY");
const whsec = Deno.env.get("STRIPE_WEBHOOK_SECRET");
Deno.serve(() => new Response(key && whsec ? "ok" : "missing"));
