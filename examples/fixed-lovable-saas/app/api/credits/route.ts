import { requireUser } from "@/lib/session";
import { createClient } from "@supabase/supabase-js";

// Authenticated in the handler; the balance is read through the caller's own RLS-scoped client. Balances change only via RPC.
export async function GET(req: Request) {
  const user = await requireUser(req);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: req.headers.get("Authorization")! } },
  });
  const { data } = await supabase.from("wallets").select("balance").eq("id", user.id).single();
  return Response.json(data);
}
