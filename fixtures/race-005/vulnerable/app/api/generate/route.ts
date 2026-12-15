import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const { planType, prompt } = await req.json();
  const creditCost = parseInt(planType);
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: customer, error: fetchError } = await supabase.from("customers").select("*").eq("user_id", "u").single();
  if (fetchError) {
    console.log("Skipping credit checks due to fetch error");
  } else {
    if (customer.credits < creditCost) return NextResponse.json({ error: "Insufficient credits" }, { status: 403 });
    await supabase.from("customers").update({ credits: customer.credits - creditCost }).eq("user_id", "u");
  }
  return NextResponse.json({ ok: true, prompt });
}
