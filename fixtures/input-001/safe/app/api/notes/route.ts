import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { title, text } = await req.json();
  await supabase.from("notes").upsert({ title: String(title).slice(0, 100), text: String(text).slice(0, 5000) });
  return Response.json({ ok: true });
}
