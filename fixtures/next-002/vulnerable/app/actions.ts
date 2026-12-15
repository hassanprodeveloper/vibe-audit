"use server";

import { admin } from "@/lib/admin";

export async function deleteAccount(userId: string) {
  await admin().from("profiles").delete().eq("id", userId);
}
