import { useProfile } from "@/hooks/useProfile";

export default function CheckoutSuccess() {
  const { profile } = useProfile();
  return <div>{profile?.plan === "pro" ? "Your plan is active." : "We are confirming your payment."}</div>;
}
