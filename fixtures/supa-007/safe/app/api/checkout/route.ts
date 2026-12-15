import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
  const { data: { user } } = await anon.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  await admin.from("orders").insert({ user_id: user!.id, total: 10 });
  return Response.json({ ok: true });
}
