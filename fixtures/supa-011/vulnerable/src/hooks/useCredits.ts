import { supabase } from "@/integrations/supabase/client";

// supabase.rpc("commented_out_call") is ignored
export async function spend(amount: number) {
  const { data } = await supabase.rpc('use_credits', { amount });
  await supabase.rpc("add_credits", { p_user_id: "x", p_amount: 1 });
  return data;
}
