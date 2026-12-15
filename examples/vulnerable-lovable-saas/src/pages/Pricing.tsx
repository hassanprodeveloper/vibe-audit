import { supabase } from "@/integrations/supabase/client";

// Sends the price from the browser; the Edge Function trusts it (PAY-006).
export default function Pricing() {
  async function buy(name: string, priceUsd: number, credits: number) {
    const { data } = await supabase.functions.invoke("create-checkout", {
      body: { name, priceUsd, credits },
    });
    window.location.href = data.url;
  }
  return (
    <main>
      <h1>Credits</h1>
      <button onClick={() => buy("Starter", 5, 100)}>Starter: 100 credits</button>
      <button onClick={() => buy("Pro", 20, 500)}>Pro: 500 credits</button>
    </main>
  );
}
