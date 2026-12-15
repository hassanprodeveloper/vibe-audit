import { createClient } from "npm:@supabase/supabase-js@2";

export async function handleWebhookEvent(event: { type: string; data: { object: { customer: string } } }) {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (event.type === "invoice.paid") {
    await supabase.from("profiles").update({ plan: "pro" }).eq("stripe_customer_id", event.data.object.customer);
  }
}
