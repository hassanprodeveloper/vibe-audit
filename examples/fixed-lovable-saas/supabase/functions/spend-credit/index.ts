import { createClient } from "npm:@supabase/supabase-js@2";

// EDGE-001, EDGE-003, SUPA-007 fix: authenticate in code and use user.id, never an id from the body.
// RACE-001 fix: one atomic RPC instead of read-then-write.
Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user }, error } = await supabase.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  if (error || !user) return new Response("Unauthorized", { status: 401 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: balance, error: rpcError } = await admin.rpc("deduct_credits", { p_user_id: user.id, p_amount: 1 });
  if (rpcError || balance === null) return new Response("insufficient credits", { status: 402 });
  return new Response("ok");
});
