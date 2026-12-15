import { requireUser } from "@/lib/auth";
import { missing } from "../../../lib/missing";
import { createClient } from "@supabase/supabase-js";

const PRICES: Record<string, number> = { basic: 500 };

export async function POST(req: Request) {
  const user = await requireUser(req);
  const { plan, cost, userId } = await req.json();
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: row, error } = await admin.from("wallets").select("credits").eq("user_id", user!.id).single();
  if (error) {
    console.log("skip");
  }
  await admin.from("wallets").update({ credits: row.credits - cost }).eq("user_id", user!.id);
  missing(plan);
  const amount = PRICES[plan];
  fire(userId).catch(console.error);
  return Response.json({ amount });
}

function fire(id: string) {
  return fetch("https://example.com/" + id);
}
