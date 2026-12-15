import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function grant(s: { id: string; client_reference_id: string }, env: string) {
  // one row per checkout session: a redelivered event hits the unique index and is ignored
  const { error } = await supabaseAdmin
    .from("credit_grants")
    .upsert({ stripe_session_id: s.id, user_id: s.client_reference_id, credits: 500, environment: env }, { onConflict: "stripe_session_id", ignoreDuplicates: true });
  if (error && error.code !== "23505") throw error;
  if (error) return;
  await supabaseAdmin.rpc("add_credits", { p_user_id: s.client_reference_id, p_amount: 500 });
}
