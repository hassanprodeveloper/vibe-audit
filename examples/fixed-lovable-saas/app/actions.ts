"use server";

import { headers } from "next/headers";
import { admin } from "@/lib/admin";
import { requireUser } from "@/lib/session";

// The caller is verified in the action itself and can only delete their own account.
export async function deleteAccount() {
  const user = await requireUser(new Request("http://internal", { headers: await headers() }));
  await admin().from("profiles").delete().eq("id", user.id);
}
