import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async () => {
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data } = await client.from("articles").select("*");
  return Response.json(data);
});
