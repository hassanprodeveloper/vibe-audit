// WARNING: deliberately vulnerable example. Do not deploy.
import { createClient } from "npm:@supabase/supabase-js@2";

// PAY-010: the sandbox or live signing secret is chosen by a query parameter, and the plan grant drops the environment.
async function verify(req: Request, env: string) {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  const secret = env === "sandbox" ? Deno.env.get("PAYMENTS_SANDBOX_WEBHOOK_SECRET") : Deno.env.get("PAYMENTS_LIVE_WEBHOOK_SECRET");
  if (!secret || !signature) throw new Error("Missing secret or signature");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const [t, v1] = signature.split(",").map((p) => p.split("=")[1] ?? "");
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== v1) throw new Error("Invalid webhook signature");
  return JSON.parse(body);
}

Deno.serve(async (req) => {
  const rawEnv = new URL(req.url).searchParams.get("env");
  if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
  const event = await verify(req, rawEnv);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (event.type === "customer.subscription.updated") {
    const sub = event.data.object;
    await supabase.from("profiles").update({ plan: "pro" }).eq("id", sub.metadata.user_id);
  }
  return Response.json({ received: true });
});
