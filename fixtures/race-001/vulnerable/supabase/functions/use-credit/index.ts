import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: { user } } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  const { data: credits } = await admin.from("credits").select("used_credits, total_credits").eq("user_id", user!.id).single();
  if (credits!.used_credits >= credits!.total_credits) return new Response("limit", { status: 402 });
  await admin.from("credits").update({ used_credits: credits!.used_credits + 1 }).eq("user_id", user!.id);
  return new Response("ok");
});
