import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Grants the plan when the success page loads, with no webhook or Stripe status check (PAY-005).
export default function CheckoutSuccess() {
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      await supabase.from("profiles").update({ plan: "pro" }).eq("id", data.user.id);
    });
  }, []);
  return <div>Thanks! Your plan is active.</div>;
}
