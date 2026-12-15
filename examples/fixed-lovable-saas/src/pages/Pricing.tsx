import { supabase } from "@/integrations/supabase/client";

// Sends only a package id; the Edge Function looks the price up on the server.
export default function Pricing() {
  async function buy(packageId: "starter" | "pro") {
    const { data } = await supabase.functions.invoke("create-checkout", { body: { packageId } });
    window.location.href = data.url;
  }
  return (
    <main>
      <h1>Credits</h1>
      <button onClick={() => buy("starter")}>Starter: 100 credits</button>
      <button onClick={() => buy("pro")}>Pro: 500 credits</button>
    </main>
  );
}
