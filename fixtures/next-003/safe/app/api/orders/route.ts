import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { getUser } from "@/lib/session";

const Order = z.object({ item_id: z.string(), quantity: z.number().int().min(1).max(10) });

export async function POST(req: Request) {
  const user = await getUser(req);
  const order = Order.parse(await req.json());
  // the user's own RLS-bound client, not the service role
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { error } = await supabase.from("orders").insert({ ...order, user_id: user.id });
  return Response.json({ ok: !error });
}
