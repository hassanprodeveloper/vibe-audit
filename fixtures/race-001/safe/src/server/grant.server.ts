import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

export const grantBonus = createServerFn({ method: "POST" }).handler(async () => {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: profile } = await admin.from("profiles").select("*").eq("id", "u").single();
  // different table: reading a profile and writing a wallet is not a read-modify-write of one balance
  await admin.from("wallets").update({ balance: 25 }).eq("user_id", profile!.id);
});
