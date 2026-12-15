import { createClient } from "npm:@supabase/supabase-js@2";

/** Resolves the signed-in user from the request's bearer token, or throws a 401 Response. */
export async function requireUser(req: Request) {
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) throw new Response("Unauthorized", { status: 401 });
  return user;
}
