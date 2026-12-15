import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

export const exportReport = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: rows } = await admin.from("reports").select("*").eq("org_id", (data as any).orgId);
  return rows;
});
