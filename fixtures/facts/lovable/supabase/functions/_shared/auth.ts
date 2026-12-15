import { createClient } from "npm:@supabase/supabase-js@2";

export async function requireUser(req: Request) {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data } = await supabase.auth.getUser(req.headers.get("Authorization")!.replace("Bearer ", ""));
  return data.user!;
}
