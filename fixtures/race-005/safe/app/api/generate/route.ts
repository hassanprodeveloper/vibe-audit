import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const COSTS: Record<string, number> = { basic: 1, premium: 4 };

export async function POST(req: Request) {
  const { planType, prompt } = await req.json();
  const creditCost = COSTS[planType];
  if (!creditCost) return NextResponse.json({ error: "Unknown plan" }, { status: 400 });
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: customer, error: fetchError } = await supabase.from("customers").select("credits").eq("user_id", "u").single();
  if (fetchError) return NextResponse.json({ error: "Could not verify credits" }, { status: 503 });
  if (customer.credits < creditCost) return NextResponse.json({ error: "Insufficient credits" }, { status: 403 });
  await supabase.rpc("deduct_credits", { p_user_id: "u", p_amount: creditCost });
  return NextResponse.json({ ok: true, prompt });
}
