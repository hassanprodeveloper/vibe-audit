import { supabase } from "@/integrations/supabase/client";

export async function spendCredit(userId: string, used: number) {
  await supabase.from("user_credits").update({ used_credits: used + 1 }).eq("user_id", userId);
}

export async function useOne() {
  return supabase.rpc("use_credits", { p_amount: 1 });
}
