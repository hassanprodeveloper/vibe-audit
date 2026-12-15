import { supabase } from "@/integrations/supabase/client";

export async function loadBalance(userId: string) {
  const { data } = await supabase.from("user_credits").select("credits_balance").eq("user_id", userId).single();
  return data?.credits_balance ?? 0;
}
