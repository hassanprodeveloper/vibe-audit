import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req: Request) {
  const { prompt, model, maxTokens } = await req.json();
  const completion = await openai.chat.completions.create({ model, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] });
  return Response.json({ text: completion.choices[0]?.message.content });
}
