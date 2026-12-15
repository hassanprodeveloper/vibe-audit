import { createClient } from "@supabase/supabase-js";

// INPUT-001: request JSON written straight to the database with no validation.
export async function POST(req: Request) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const note = await req.json();
  await supabase.from("notes").upsert({ ...note });
  return Response.json({ ok: true });
}
