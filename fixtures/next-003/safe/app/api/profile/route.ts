import { admin } from "@/lib/admin";
import { getUser } from "@/lib/session";

export async function PATCH(req: Request) {
  const user = await getUser(req);
  const body = await req.json();
  const { error } = await admin().from("profiles").update({ display_name: body.display_name, avatar_url: body.avatar_url }).eq("id", user.id);
  return Response.json({ ok: !error });
}
