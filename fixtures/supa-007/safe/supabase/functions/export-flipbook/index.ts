import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { userId, bookId } = await req.json();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: { user } } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
  if (!user || user.id !== userId) return new Response("Forbidden", { status: 403 });
  const { data } = await admin.from("books").select("*").eq("id", bookId).eq("user_id", user.id);
  return Response.json(data);
});
