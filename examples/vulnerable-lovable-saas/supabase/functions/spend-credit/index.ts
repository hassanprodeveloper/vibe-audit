// WARNING: deliberately vulnerable example. Do not deploy.
import { createClient } from "npm:@supabase/supabase-js@2";

// verify_jwt = false (config.toml), service-role client, no auth.getUser check (EDGE-001, EDGE-003),
// user id from the body (SUPA-007), read-then-write balance update (RACE-001).
Deno.serve(async (req) => {
  const { userId } = await req.json();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: credits } = await admin.from("credits").select("used_credits, total_credits").eq("user_id", userId).single();
  if (credits!.used_credits >= credits!.total_credits) return new Response("limit", { status: 402 });
  await admin.from("credits").update({ used_credits: credits!.used_credits + 1 }).eq("user_id", userId);
  return new Response("ok");
});
