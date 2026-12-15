import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_MESSAGES = 20;
const MAX_CHARS = 4000;

Deno.serve(async (req) => {
  // LLM-001 fix: authenticate the caller.
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user }, error } = await supabase.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  if (error || !user) return new Response("Unauthorized", { status: 401 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // LLM-002 fix: rate limit in a shared store.
  const { data: allowed } = await admin.rpc("check_rate_limit", { p_key: user.id, p_max: 10, p_window_seconds: 60 });
  if (!allowed) return new Response("Too many requests", { status: 429 });

  // LLM-003 fix: bound the input, then reserve credits before the provider call.
  const body = await req.json();
  const messages = body.messages.slice(-MAX_MESSAGES).map((m: { role: string; content: string }) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: String(m.content).slice(0, MAX_CHARS),
  }));
  const { data: reserved } = await admin.rpc("reserve_credits", { p_user_id: user.id, p_amount: 1 });
  if (!reserved) return new Response("Insufficient credits", { status: 402 });

  // Model and system prompt are chosen on the server.
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini", messages: [{ role: "system", content: "You are a helpful assistant." }, ...messages] }),
  });
  return new Response(await res.text());
});
