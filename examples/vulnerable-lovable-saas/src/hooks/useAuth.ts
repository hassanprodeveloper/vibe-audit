import { useProfile } from "@/hooks/useProfile";

export function useAuth() {
  const { profile } = useProfile();
  return { isAdmin: profile?.plan === "admin" };
}
