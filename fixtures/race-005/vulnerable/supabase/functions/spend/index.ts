import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { cost } = await req.json();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin.rpc("deduct_credits", { p_user_id: "u", p_amount: cost });
  return new Response("ok");
});
