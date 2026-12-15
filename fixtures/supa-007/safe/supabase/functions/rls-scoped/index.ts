import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { userId } = await req.json();
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization")! } },
  });
  const { data } = await client.from("notes").select("*").eq("user_id", userId);
  return Response.json(data);
});
