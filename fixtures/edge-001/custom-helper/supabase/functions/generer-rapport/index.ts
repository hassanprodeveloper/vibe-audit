import { createClient } from "npm:@supabase/supabase-js@2";
import { exigerAdministrateur } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  await exigerAdministrateur(req);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin.from("rapports").insert({ kind: "mensuel" });
  return new Response("ok");
});
