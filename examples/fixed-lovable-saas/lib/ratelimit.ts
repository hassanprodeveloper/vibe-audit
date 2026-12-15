import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Shared-store limiter (in-memory counters reset on serverless cold starts).
const limiter = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(10, "1 m") });

export async function enforceRateLimit(key: string): Promise<Response | undefined> {
  const { success } = await limiter.limit(key);
  return success ? undefined : new Response("Too many requests", { status: 429 });
}
