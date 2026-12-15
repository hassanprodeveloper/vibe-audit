import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async () => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: row } = await admin.from("credits").select("balance").eq("user_id", "u").single();
  // compare-and-swap: the update only applies if the balance is still what we read
  const { data: updated } = await admin.from("credits").update({ balance: row!.balance - 1 }).eq("user_id", "u").eq("balance", row!.balance).select();
  if (!updated?.length) return new Response("retry", { status: 409 });
  return new Response("ok");
});
