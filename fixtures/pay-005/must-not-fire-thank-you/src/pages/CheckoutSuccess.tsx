import { useProfile } from "@/hooks/useProfile";

export default function CheckoutSuccess() {
  const { profile } = useProfile();
  return <div>Thanks for your purchase! {profile?.plan === "pro" ? "Your plan is active." : "We are confirming your payment."}</div>;
}
