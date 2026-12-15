import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("no signature", { status: 400 });
  const event = await req.json();
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (event.type === "invoice.paid") {
    await supabase.from("profiles").update({ plan: "pro" }).eq("stripe_customer_id", event.data.object.customer);
  }
  return new Response("ok");
});
