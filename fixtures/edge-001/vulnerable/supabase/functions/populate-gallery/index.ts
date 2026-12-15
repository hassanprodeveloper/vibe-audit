import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { title, url } = await req.json();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin.from("art_gallery").insert({ title, url });
  return new Response("ok");
});
