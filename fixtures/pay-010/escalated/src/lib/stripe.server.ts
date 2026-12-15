export type Env = "sandbox" | "live";

export async function verifyWebhook(req: Request, env: Env) {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  const secret = env === "sandbox" ? process.env.PAYMENTS_SANDBOX_WEBHOOK_SECRET : process.env.PAYMENTS_LIVE_WEBHOOK_SECRET;
  if (!secret || !signature) throw new Error("Missing secret or signature");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const [t, v1] = signature.split(",").map((p) => p.split("=")[1] ?? "");
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`));
  if (Buffer.from(mac).toString("hex") !== v1) throw new Error("Invalid webhook signature");
  return JSON.parse(body);
}
