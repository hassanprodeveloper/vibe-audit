import { admin } from "@/lib/admin";
import { getUser } from "@/lib/session";

export async function PATCH(req: Request) {
  const user = await getUser(req);
  const body = await req.json();
  const { error } = await admin().from("profiles").update(body).eq("id", user.id);
  return Response.json({ ok: !error });
}
