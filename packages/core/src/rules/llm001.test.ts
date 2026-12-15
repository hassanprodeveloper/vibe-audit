import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const llm001 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "LLM-001");

describe("LLM-001: LLM provider call with no authentication", () => {
  it("flags anonymous Edge, Next and TanStack routes, including passthrough proxies", async () => {
    const findings = await llm001("llm-001/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/chat/route.ts",
      "src/server/summarize.server.ts",
      "supabase/functions/chat-assistant/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "critical" && f.confidence === "high" && f.fix?.type === "ts")).toBe(true);
    expect(findings[0]?.message).toMatch(/forwards .*messages.*model.*system/i);
  });

  it("accepts auth calls, custom auth helpers, shared-secret cron functions and Clerk auth()", async () => {
    expect(await llm001("llm-001/safe")).toEqual([]);
  });

  it("downgrades an intentionally public chat that has a per-IP rate limiter", async () => {
    const findings = await llm001("llm-001/public-limited");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "medium", confidence: "medium" });
  });

  it("reports a platform-JWT-only function with low confidence because the anon key is a valid JWT", async () => {
    const findings = await llm001("llm-001/platform-jwt");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.confidence).toBe("low");
    expect(findings[0]?.message).toMatch(/anon key/i);
  });
});
