import { admin } from "@/lib/admin";
import { getUser } from "@/lib/session";

export async function POST(req: Request) {
  const user = await getUser(req);
  const payload = await req.json();
  const { error } = await admin().from("orders").insert({ ...payload, user_id: user.id });
  return Response.json({ ok: !error });
}
