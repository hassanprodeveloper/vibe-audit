import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { session_id, user_id, credits } = await req.json();
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // The session id is only recorded, never looked up at Stripe.
  await supabase.rpc("add_credits", { p_user_id: user_id, p_amount: credits, p_ref: session_id });
  return new Response(JSON.stringify({ ok: true }));
});
