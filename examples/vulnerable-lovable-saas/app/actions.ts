"use server";

import { admin } from "@/lib/admin";

// NEXT-002: a Server Action with a service-role client and no check of its own.
export async function deleteAccount(userId: string) {
  await admin().from("profiles").delete().eq("id", userId);
}
