import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

// AUTH-001: the admin gate lives only in the browser; orders and the admin RPC are reachable by any signed-in user.
export default function Admin() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" />;

  const orders = supabase.from("orders").select("*");
  const users = supabase.rpc("admin_list_users");
  return <pre>{String(orders)}{String(users)}</pre>;
}
