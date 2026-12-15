"use client";

const STRIPE_KEY = "sk_live_XXXXXXXXXXXXXXXXXXXXXXXX";

export function PayButton() {
  return <button onClick={() => fetch("https://api.stripe.com/v1/charges", { headers: { Authorization: "Bearer " + STRIPE_KEY } })}>Pay</button>;
}
