import { admin } from "@/lib/admin";
import { getUser } from "@/lib/session";

// NEXT-003: mass assignment. The whole body is written with a service-role client, including credits or plan.
export async function PATCH(req: Request) {
  const user = await getUser(req);
  const body = await req.json();
  const { error } = await admin().from("profiles").update(body).eq("id", user.id);
  return Response.json({ ok: !error });
}
