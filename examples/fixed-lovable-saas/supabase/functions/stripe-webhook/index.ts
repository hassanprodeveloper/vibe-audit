import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";
import { handleWebhookEvent } from "../_shared/handle.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  // PAY-001 fix: verify the signature over the raw body.
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      req.headers.get("stripe-signature")!,
      Deno.env.get("STRIPE_WEBHOOK_SECRET")!,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return new Response("invalid signature", { status: 400 });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // PAY-003 fix: record the event id first; a duplicate delivery hits the primary key and is skipped.
  const { error: dupError } = await supabase.from("stripe_events").insert({ id: event.id, type: event.type });
  if (dupError?.code === "23505") return Response.json({ received: true, duplicate: true });

  // PAY-009 fix: await the work, and return 500 so Stripe retries when it fails.
  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await supabase.rpc("add_credits", {
        p_user_id: session.client_reference_id,
        p_amount: Number(session.metadata?.credits ?? 0),
      });
    }
    await handleWebhookEvent(event);
  } catch (e) {
    console.error("webhook handler failed", event.id, e);
    await supabase.from("stripe_events").delete().eq("id", event.id); // let Stripe retry
    return new Response("handler failed", { status: 500 });
  }
  return Response.json({ received: true });
});
