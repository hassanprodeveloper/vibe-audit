import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

export const listNotes = createServerFn({ method: "POST" }).handler(async ({ data }) => {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { userId } = data as { userId: string };
  const { data: rows } = await admin.from("notes").select("*").eq("user_id", userId);
  return rows;
});
