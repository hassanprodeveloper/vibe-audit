import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";

export async function handleWebhookEvent(event: Stripe.Event) {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (event.type === "invoice.paid") {
    const invoice = event.data.object as Stripe.Invoice;
    const { error } = await supabase.from("profiles").update({ plan: "pro" }).eq("stripe_customer_id", invoice.customer as string);
    if (error) throw error;
  }
}
