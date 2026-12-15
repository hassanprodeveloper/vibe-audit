import OpenAI from "openai";
import { admin } from "@/lib/admin";
import { requireUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/ratelimit";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// RACE-002 fix: reserve the credit atomically before the paid call and refund it if the call fails.
export async function POST(req: Request) {
  const user = await requireUser(req);
  const limited = await enforceRateLimit(user.id);
  if (limited) return limited;
  const { prompt } = await req.json();
  const { data: reserved } = await admin().rpc("reserve_credits", { p_user_id: user.id, p_amount: 1 });
  if (!reserved) return Response.json({ error: "insufficient credits" }, { status: 402 });
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 500,
      messages: [{ role: "user", content: String(prompt).slice(0, 4000) }],
    });
    return Response.json({ text: completion.choices[0]?.message.content });
  } catch (e) {
    await admin().rpc("add_credits", { p_user_id: user.id, p_amount: 1 });
    throw e;
  }
}
