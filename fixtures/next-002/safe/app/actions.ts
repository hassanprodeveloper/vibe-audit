"use server";

import { createServerClient } from "@supabase/ssr";
import { admin } from "@/lib/admin";

export async function deleteAccount() {
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { cookies: {} as never });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  await admin().from("profiles").delete().eq("id", user.id);
}
