import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_MESSAGES = 20;

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user } } = await supabase.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  if (!user) return new Response("no", { status: 401 });
  const body = await req.json();
  const messages = body.messages.slice(-MAX_MESSAGES).map((m: { role: string; content: string }) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  const { error } = await supabase.rpc("reserve_credits", { p_user_id: user.id, p_amount: 1 });
  if (error) return new Response("insufficient credits", { status: 402 });
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}` },
    body: JSON.stringify({ model: "gpt-4o-mini", messages }),
  });
  return new Response(await res.text());
});
