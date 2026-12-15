import { admin } from "@/lib/admin";

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  const { data: { user } } = await admin().auth.getUser(token);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { amount } = await req.json();
  const { error } = await admin().from("wallets").update({ balance: amount }).eq("user_id", user.id);
  return Response.json({ ok: !error });
}
