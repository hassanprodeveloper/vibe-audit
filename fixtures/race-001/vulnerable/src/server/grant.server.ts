import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

export const grantBonus = createServerFn({ method: "POST" }).handler(async () => {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: wallet } = await admin.from("wallets").select("*").eq("user_id", "u").single();
  const next = wallet.balance + 25;
  await admin.from("wallets").update({ balance: next }).eq("user_id", "u");
});
