import { useProfile } from "@/hooks/useProfile";

// Admin gate that lives only in the browser (AUTH-001).
export default function Admin() {
  const { profile } = useProfile();
  if (profile?.plan !== "admin") return <div>Not found</div>;
  return <div>Admin panel</div>;
}
