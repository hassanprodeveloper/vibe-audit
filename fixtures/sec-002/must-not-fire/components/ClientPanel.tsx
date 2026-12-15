"use client";

export function ClientPanel({ plan, url }: { plan?: string; url?: string }) {
  return <pre>{plan}{url}</pre>;
}
