import { checkSignature } from "../_shared/missing-helper.ts";

Deno.serve(async (req) => {
  const body = await req.text();
  const ok = await checkSignature(body, req.headers.get("stripe-signature") ?? "");
  if (!ok) return new Response("no", { status: 400 });
  const event = JSON.parse(body);
  return new Response(event.type);
});
