import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";

const limiter = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.fixedWindow(10, "10 s") });

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "anon";
  const { success } = await limiter.limit(ip);
  if (!success) return new Response("Too many requests", { status: 429 });
  const { messages } = await req.json();
  return streamText({ model: openai("gpt-4o-mini"), messages }).toDataStreamResponse();
}
