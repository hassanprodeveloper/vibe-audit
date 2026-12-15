import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

// RACE-002: credits are deducted after the paid call, so failures and parallel requests get free generations.
export async function POST(req: Request) {
  const { userId, prompt } = await req.json();
  const completion = await openai.chat.completions.create({ model: "gpt-4o-mini", messages: [{ role: "user", content: prompt }] });
  await supabase.rpc("deduct_credits", { p_user_id: userId, p_amount: 1 });
  return Response.json({ text: completion.choices[0]?.message.content });
}
