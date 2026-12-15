"use client";

export function Admin() {
  const key = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;
  return <span>{key ? "configured" : "missing"}</span>;
}
