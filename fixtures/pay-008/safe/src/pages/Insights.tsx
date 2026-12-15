import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function Insights({ isPro }: { isPro: boolean }) {
  const [data, setData] = useState<unknown>(null);
  useEffect(() => {
    if (isPro) supabase.functions.invoke("get-insights").then((r) => setData(r.data));
  }, [isPro]);
  return isPro ? <pre>{JSON.stringify(data)}</pre> : <p>Upgrade</p>;
}
