import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: Request) {
  await requireAdmin(req);
  const body = await req.json();
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  await supabase.from("wallets").update({ credits: body.credits }).eq("user_id", body.target);
  return Response.json({ ok: true });
}
