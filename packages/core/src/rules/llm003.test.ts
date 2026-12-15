import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const llm003 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "LLM-003");

describe("LLM-003: no per-user quota before the call and unbounded input", () => {
  it("flags authenticated routes with no quota check and unbounded input (Edge, Next, TanStack)", async () => {
    const findings = await llm003("llm-003/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/chat/route.ts",
      "src/server/ask.server.ts",
      "supabase/functions/chat/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "high" && f.fix?.type === "ts")).toBe(true);
    expect(findings[0]?.message).toMatch(/unbounded/i);
  });

  it("accepts a reserve-credits RPC before the call plus a bounded input", async () => {
    expect(await llm003("llm-003/safe")).toEqual([]);
  });

  it("does not fire when a quota RPC runs before the call, even if input is unbounded", async () => {
    expect(await llm003("llm-003/quota-only")).toEqual([]);
  });

  it("reports medium severity when input is bounded but there is no quota", async () => {
    const findings = await llm003("llm-003/bounded-only");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("medium");
  });
});
