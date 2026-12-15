import { createServerFn } from "@tanstack/react-start";
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const summarize = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: (data as { text: string }).text }],
  });
  return completion.choices[0]?.message.content;
});
