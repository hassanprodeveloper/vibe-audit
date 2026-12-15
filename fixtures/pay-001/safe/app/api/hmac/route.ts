import { createHmac, timingSafeEqual } from "node:crypto";

export async function POST(req: Request) {
  const payload = await req.text();
  const header = req.headers.get("stripe-signature") ?? "";
  const [t, v1] = header.split(",").map((p) => p.split("=")[1] ?? "");
  const expected = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET!).update(`${t}.${payload}`).digest("hex");
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(v1 ?? ""))) return new Response("bad", { status: 400 });
  return new Response("ok");
}
