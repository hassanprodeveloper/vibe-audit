import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);

export async function GET(req: Request) {
  const { data } = await supabase.from("profiles").select("plan").eq("id", new URL(req.url).searchParams.get("user_id"));
  return Response.json({ plan: data?.[0]?.plan ?? "pending" });
}
