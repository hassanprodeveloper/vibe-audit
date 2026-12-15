// WARNING: deliberately vulnerable example. Do not deploy.
import { createClient } from "npm:@supabase/supabase-js@2";
import { handleWebhookEvent } from "../_shared/handle.ts";

// PAY-001: the signature header is read but never verified with constructEventAsync.
Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("no signature", { status: 400 });
  const event = await req.json();
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // PAY-003: grants credits with no event-level dedupe, so a redelivery grants twice.
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    await supabase.rpc("add_credits", { p_user_id: session.client_reference_id, p_amount: 500 });
  }

  // PAY-009: responds first and runs the handler afterwards, swallowing its errors.
  handleWebhookEvent(event).catch((e) => console.error(e));
  return new Response(JSON.stringify({ received: true }), { status: 200 });
});
