import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// The paywall is enforced by an RLS policy on premium_reports (active subscription required).
// This component only decides what to show: non-subscribers simply get no rows.
export default function Premium() {
  const [reports, setReports] = useState<unknown[]>([]);

  useEffect(() => {
    supabase.from("premium_reports").select("*").then(({ data }) => setReports(data ?? []));
  }, []);

  if (reports.length === 0) return <div>Upgrade to see premium reports</div>;
  return <ul>{reports.map((r, i) => <li key={i}>{JSON.stringify(r)}</li>)}</ul>;
}
