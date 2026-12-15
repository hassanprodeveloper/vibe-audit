import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: allowed } = await supabase.rpc("check_rate_limit", { p_key: ip, p_max: 20 });
  if (!allowed) return new Response("slow down", { status: 429 });
  const { question } = await req.json();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}` },
    body: JSON.stringify({ model: "gpt-4o-mini", messages: [{ role: "user", content: String(question).slice(0, 500) }] }),
  });
  return new Response(await res.text());
});
