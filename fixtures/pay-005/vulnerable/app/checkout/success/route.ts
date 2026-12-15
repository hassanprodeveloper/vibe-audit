import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

// Stripe redirects here after checkout. The plan comes from the query string, nothing is checked with Stripe.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const userId = url.searchParams.get("user_id");
  const plan = url.searchParams.get("plan");
  await supabase.from("profiles").update({ plan }).eq("id", userId);
  return Response.redirect(new URL("/dashboard", req.url));
}
