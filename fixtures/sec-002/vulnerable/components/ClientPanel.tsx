"use client";

export function ClientPanel({ apiSecret }: { apiSecret?: string }) {
  return <pre>{apiSecret}</pre>;
}
