import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const event = JSON.parse(payload);
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  if (event.type === "checkout.session.completed") {
    await supabase.from("profiles").update({ plan: "pro" }).eq("id", event.data.object.client_reference_id);
  }
  return new Response("ok");
}
