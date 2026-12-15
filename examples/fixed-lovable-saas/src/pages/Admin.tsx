import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Access is enforced by public.admin_summary() (checks user_roles in the database); the page only renders the result.
export default function Admin() {
  const [users, setUsers] = useState<number | null>(null);
  useEffect(() => {
    supabase.rpc("admin_summary").then(({ data, error }) => setUsers(error ? null : Number(data)));
  }, []);
  if (users === null) return <div>Not found</div>;
  return <div>Admin panel: {users} users</div>;
}
