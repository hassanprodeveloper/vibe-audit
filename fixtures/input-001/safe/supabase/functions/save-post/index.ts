import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod";

const Post = z.object({ title: z.string().max(200), body: z.string().max(10000) });

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization")! } } });
  const parsed = Post.safeParse(await req.json());
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  const { error } = await supabase.from("posts").insert(parsed.data);
  return new Response(JSON.stringify({ ok: !error }));
});
