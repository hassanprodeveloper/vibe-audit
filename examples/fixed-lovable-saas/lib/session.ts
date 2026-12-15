import { createClient } from "@supabase/supabase-js";

/** Resolves the signed-in user from the bearer token or throws a 401 Response. */
export async function requireUser(req: Request): Promise<{ id: string }> {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) throw new Response("Unauthorized", { status: 401 });
  return { id: user.id };
}
