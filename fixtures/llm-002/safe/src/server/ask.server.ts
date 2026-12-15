import { createServerFn } from "@tanstack/react-start";
import OpenAI from "openai";
import { checkRateLimit } from "./limits";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const ask = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  await checkRateLimit("ask");
  const completion = await client.chat.completions.create({ model: "gpt-4o-mini", messages: [{ role: "user", content: String((data as any).q) }] });
  return completion.choices[0]?.message.content;
});
