import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

serve(async (req) => {
  const { messages, language } = await req.json();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o", messages: [{ role: "system", content: `Answer in ${language}` }, ...messages] }),
  });
  return new Response(await res.text());
});
