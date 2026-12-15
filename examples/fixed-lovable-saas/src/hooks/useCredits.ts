import { supabase } from "@/integrations/supabase/client";

// Spending happens on the server (spend-credit Edge Function -> atomic RPC). The browser never writes a balance.
export async function spendCredit() {
  return supabase.functions.invoke("spend-credit");
}

// Defined in supabase/migrations/20260102000000_security_fixes.sql, invoker rights, own row only.
export async function refreshBalance() {
  return supabase.rpc("get_balance_summary");
}
