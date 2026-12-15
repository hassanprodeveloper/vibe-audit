import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

// Grants the plan because the page loaded; the redirect itself is trusted.
export default function PaymentSuccess() {
  const [params] = useSearchParams();
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      await supabase.from("profiles").update({ plan: params.get("plan") ?? "pro" }).eq("id", data.user.id);
    });
  }, [params]);
  return <div>Thanks! Your plan is active.</div>;
}
