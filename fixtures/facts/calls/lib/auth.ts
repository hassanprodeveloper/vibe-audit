import { createClient } from "@supabase/supabase-js";

export async function requireUser(req: Request) {
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
  const { data } = await supabase.auth.getUser(req.headers.get("authorization") ?? "");
  return data.user;
}
