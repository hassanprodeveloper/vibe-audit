import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const llm002 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "LLM-002");

describe("LLM-002: LLM route with no rate limit", () => {
  it("scales severity: high when anonymous, medium when authenticated, low when credit-gated", async () => {
    const findings = await llm002("llm-002/vulnerable");

    expect(findings.map((f) => [f.file, f.severity])).toEqual([
      ["supabase/functions/anon-chat/index.ts", "high"],
      ["supabase/functions/authed-chat/index.ts", "medium"],
      ["supabase/functions/credit-chat/index.ts", "low"],
    ]);
    expect(findings.every((f) => f.fix?.type === "ts")).toBe(true);
  });

  it("accepts Upstash limiters, rate-limit RPCs and limiter helpers", async () => {
    expect(await llm002("llm-002/safe")).toEqual([]);
  });
});
