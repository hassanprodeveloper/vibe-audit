import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const ask = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
  const { data: { user } } = await supabase.auth.getUser((data as any).token);
  if (!user) throw new Error("unauthorized");
  const completion = await client.chat.completions.create({ model: "gpt-4o-mini", messages: (data as any).messages });
  return completion.choices[0]?.message.content;
});
