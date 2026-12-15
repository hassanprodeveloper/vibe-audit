import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST() {
  // atomic: the increment happens inside one SQL statement
  await supabase.rpc("add_credits", { p_user_id: "u", p_amount: 100 });
  // non-balance counter: a lost update is harmless
  const { data: page } = await supabase.from("pages").select("views_count").eq("id", 1).single();
  await supabase.from("pages").update({ views_count: page!.views_count + 1 }).eq("id", 1);
  return new Response("ok");
}
