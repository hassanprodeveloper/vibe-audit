import { createClient } from "npm:@supabase/supabase-js@2";

export async function handleWebhookEvent(event: { type: string }) {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (event.type === "checkout.session.completed") await supabase.rpc("add_credits", { p_user_id: "u", p_amount: 5 });
}
