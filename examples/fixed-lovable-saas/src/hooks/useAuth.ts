import { useProfile } from "@/hooks/useProfile";

// UI hint only. Admin data is protected in the database (see admin_summary()).
export function useAuth() {
  const { profile } = useProfile();
  return { isAdmin: profile?.plan === "admin" };
}
