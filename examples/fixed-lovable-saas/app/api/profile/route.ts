import { admin } from "@/lib/admin";
import { requireUser } from "@/lib/session";

// NEXT-003 fix: only an allow-list of harmless fields is written; credits and plan cannot arrive from the body.
export async function PATCH(req: Request) {
  const user = await requireUser(req);
  const body = await req.json();
  const displayName = typeof body.display_name === "string" ? body.display_name.slice(0, 80) : undefined;
  if (displayName === undefined) return Response.json({ error: "display_name required" }, { status: 400 });
  const { error } = await admin().from("profiles").update({ display_name: displayName }).eq("id", user.id);
  return Response.json({ ok: !error });
}
