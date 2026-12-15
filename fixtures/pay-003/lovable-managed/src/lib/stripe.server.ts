import { createHmac, timingSafeEqual } from "node:crypto";

export async function verifyWebhook(req: Request, env: string) {
  const body = await req.text();
  const secret = env === "live" ? process.env.PAYMENTS_LIVE_WEBHOOK_SECRET! : process.env.PAYMENTS_SANDBOX_WEBHOOK_SECRET!;
  const [t, v1] = (req.headers.get("stripe-signature") ?? "").split(",").map((p) => p.split("=")[1] ?? "");
  const expected = createHmac("sha256", secret).update(`${t}.${body}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(v1 ?? "", "hex"))) throw new Error("Invalid webhook signature");
  return JSON.parse(body);
}
