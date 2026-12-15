import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODELS = { fast: "gpt-4o-mini", smart: "gpt-4o" } as const;

export async function POST(req: Request) {
  const { prompt, tier } = await req.json();
  // the client picks a tier name; the server owns the model id and the limits
  const model = tier === "smart" ? MODELS.smart : MODELS.fast;
  const completion = await openai.chat.completions.create({ model, max_tokens: 500, messages: [{ role: "user", content: String(prompt).slice(0, 4000) }] });
  return Response.json({ text: completion.choices[0]?.message.content });
}
