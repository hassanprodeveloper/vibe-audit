import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/session";

// INPUT-001 fix: validate and pick fields before writing; the user is authenticated and RLS applies.
export async function POST(req: Request) {
  const user = await requireUser(req);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: req.headers.get("Authorization")! } },
  });
  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.slice(0, 200) : "";
  if (!title) return Response.json({ error: "title required" }, { status: 400 });
  await supabase.from("notes").insert({ title, user_id: user.id });
  return Response.json({ ok: true });
}
