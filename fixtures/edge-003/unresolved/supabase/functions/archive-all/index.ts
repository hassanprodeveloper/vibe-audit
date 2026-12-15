import { createClient } from "npm:@supabase/supabase-js@2";
import { requireCaller } from "../_shared/not-committed.ts";

Deno.serve(async (req) => {
  await requireCaller(req);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin.from("items").update({ archived: true }).neq("id", "");
  return new Response("ok");
});
