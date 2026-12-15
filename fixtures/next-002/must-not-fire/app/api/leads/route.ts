import { admin } from "@/lib/admin";

export async function POST(req: Request) {
  const { email } = await req.json();
  await admin().from("leads").insert({ email });
  return Response.json({ ok: true });
}
