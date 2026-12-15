import { supabase } from "@/integrations/supabase/client";

// Browser code that mutates the balance directly (RACE-005, and works because of SUPA-009).
export async function spendCredit(userId: string, used: number) {
  await supabase.from("user_credits").update({ used_credits: used + 1 }).eq("user_id", userId);
}

// Calls an RPC that is not defined in any committed migration (SUPA-011).
export async function refreshBalance() {
  return supabase.rpc("get_balance_summary");
}
