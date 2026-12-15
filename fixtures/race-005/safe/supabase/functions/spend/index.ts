import { createClient } from "npm:@supabase/supabase-js@2";

const COST = 2;

Deno.serve(async () => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin.rpc("deduct_credits", { p_user_id: "u", p_amount: COST });
  return new Response("ok");
});
