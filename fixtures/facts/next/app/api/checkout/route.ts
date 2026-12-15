import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const body = await req.json();
  return NextResponse.json({ ok: true, plan: body.plan });
}

export const GET = async () => NextResponse.json({ ok: true });

export function helper() {
  return 1;
}
