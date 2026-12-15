import { ClientPanel } from "@/components/ClientPanel";
import { ServerThing } from "@/components/ServerThing";

export default function Page() {
  return (
    <>
      <ClientPanel plan="pro" url={process.env.NEXT_PUBLIC_SITE_URL} />
      <ServerThing apiKey={process.env.STRIPE_SECRET_KEY} />
    </>
  );
}
