import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

// AUTH-002 fix: the decision comes from the Supabase session, not from a flag the user can set.
export function ProtectedRoute({ children }: { children: JSX.Element }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  if (signedIn === null) return null;
  return signedIn ? children : <Navigate to="/login" />;
}
