import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

export const exportReport = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: claims } = await admin.auth.getClaims((data as any).token);
  const { data: rows } = await admin.from("reports").select("*").eq("org_id", claims?.claims.sub);
  return rows;
});
