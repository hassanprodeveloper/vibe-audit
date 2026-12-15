export function ServerThing({ apiKey }: { apiKey?: string }) {
  return <span>{apiKey ? "ok" : "no"}</span>;
}
