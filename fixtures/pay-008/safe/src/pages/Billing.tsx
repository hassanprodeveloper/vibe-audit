import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function Billing({ isSubscribed }: { isSubscribed: boolean }) {
  const [rows, setRows] = useState<unknown[]>([]);
  useEffect(() => {
    supabase.from("subscriptions").select("*").then(({ data }) => setRows(data ?? []));
  }, []);
  return isSubscribed ? <p>Manage plan ({rows.length})</p> : <p>Subscribe</p>;
}
