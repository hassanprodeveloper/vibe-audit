import { createClient } from "npm:@supabase/supabase-js@2";

export async function exigerUtilisateur(req: Request) {
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data } = await client.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  if (!data.user) throw new Response("non", { status: 401 });
  return data.user;
}
