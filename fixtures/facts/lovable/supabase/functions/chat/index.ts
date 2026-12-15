import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireUser } from "../_shared/auth.ts";

serve(async (req) => {
  const user = await requireUser(req);
  const { prompt } = await req.json();
  return new Response(JSON.stringify({ user: user.id, prompt, key: Deno.env.get("OPENAI_API_KEY") }), { status: 200 });
});
