import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { userId, bookId } = await req.json();
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await admin.from("books").select("*").eq("id", bookId).eq("user_id", userId);
  return Response.json(data);
});
