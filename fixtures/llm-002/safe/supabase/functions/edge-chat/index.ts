import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user } } = await supabase.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  const { data: ok } = await supabase.rpc("check_rate_limit", { p_key: user!.id });
  if (!ok) return new Response("slow down", { status: 429 });
  const { messages } = await req.json();
  const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", body: JSON.stringify({ model: "claude-haiku-4-5", messages }) });
  return new Response(await res.text());
});
