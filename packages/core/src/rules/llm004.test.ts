import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const llm004 = async (name: string) => (await scan(fixture(`llm-004/${name}`))).filter((f) => f.ruleId === "LLM-004");

describe("LLM-004: client-chosen model or parameters (Tier 3)", () => {
  it("flags a model and token limit taken from the request body", async () => {
    const [finding, ...rest] = await llm004("vulnerable");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ severity: "low", file: "app/api/chat/route.ts", line: 7 });
    expect(finding?.message).toContain("model");
    expect(finding?.message).toContain("max_tokens");
  });

  it("accepts a server-owned model chosen from a client tier name", async () => {
    expect(await llm004("safe")).toEqual([]);
  });
});
