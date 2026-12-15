import { createClient } from "@supabase/supabase-js";

export async function requireAdmin(req: Request) {
  const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
  const { data } = await anon.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
  if (data.user?.app_metadata?.role !== "admin") throw new Response("forbidden", { status: 403 });
  return data.user;
}
