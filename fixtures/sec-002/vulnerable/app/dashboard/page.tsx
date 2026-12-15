import { ClientPanel } from "@/components/ClientPanel";

export default function Page() {
  return (
    <ClientPanel
      apiSecret={process.env.STRIPE_SECRET_KEY}
    />
  );
}
