import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: Request) {
  const { userId, prompt } = await req.json();
  const { error } = await supabase.rpc("deduct_credits", { p_user_id: userId, p_amount: 1 });
  if (error) return new Response("Insufficient credits", { status: 402 });
  const completion = await openai.chat.completions.create({ model: "gpt-4o-mini", messages: [{ role: "user", content: prompt }] });
  return Response.json({ text: completion.choices[0]?.message.content });
}
