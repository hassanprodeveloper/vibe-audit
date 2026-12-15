import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/useProfile";

// The paywall is only this React check; the table behind it is readable by any signed-in user (PAY-008).
export default function Premium() {
  const { profile } = useProfile();
  const [reports, setReports] = useState<unknown[]>([]);

  useEffect(() => {
    supabase.from("premium_reports").select("*").then(({ data }) => setReports(data ?? []));
  }, []);

  if (profile?.plan !== "pro") return <div>Upgrade to see premium reports</div>;
  return <ul>{reports.map((r, i) => <li key={i}>{JSON.stringify(r)}</li>)}</ul>;
}
