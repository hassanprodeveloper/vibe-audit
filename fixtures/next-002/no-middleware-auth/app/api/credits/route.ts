import { admin } from "@/lib/admin";

export async function POST(req: Request) {
  const { userId, amount } = await req.json();
  const { error } = await admin().from("wallets").update({ balance: amount }).eq("user_id", userId);
  return Response.json({ ok: !error });
}
