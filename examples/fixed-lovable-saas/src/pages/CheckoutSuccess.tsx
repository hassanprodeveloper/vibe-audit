import { useProfile } from "@/hooks/useProfile";

// Display only. Credits and plan are granted by the verified Stripe webhook, never from this page.
export default function CheckoutSuccess() {
  const { profile } = useProfile();
  return <div>Thanks! {profile?.plan === "pro" ? "Your plan is active." : "We are confirming your payment."}</div>;
}
