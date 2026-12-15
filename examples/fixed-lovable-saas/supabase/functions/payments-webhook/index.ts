import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { createClient } from "npm:@supabase/supabase-js@2";

// PAY-010 fix: sandbox events never grant. Only the live endpoint grants, and the environment is stored with the grant.
async function verify(req: Request, env: "sandbox" | "live") {
  const signature = req.headers.get("stripe-signature") ?? "";
  const body = await req.text();
  const secret = env === "sandbox" ? Deno.env.get("PAYMENTS_SANDBOX_WEBHOOK_SECRET") : Deno.env.get("PAYMENTS_LIVE_WEBHOOK_SECRET");
  if (!secret || !signature) throw new Error("Missing secret or signature");
  const [t, v1] = signature.split(",").map((p) => p.split("=")[1] ?? "");
  const expected = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(v1 ?? ""))) throw new Error("Invalid webhook signature");
  return JSON.parse(body);
}

Deno.serve(async (req) => {
  const rawEnv = new URL(req.url).searchParams.get("env");
  if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
  const event = await verify(req, rawEnv);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (event.type === "customer.subscription.updated" && rawEnv === "live") {
    const sub = event.data.object;
    await supabase.from("profiles").update({ plan: "pro", plan_environment: rawEnv }).eq("id", sub.metadata.user_id);
  }
  return Response.json({ received: true });
});
