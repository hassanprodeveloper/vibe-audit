import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const race002 = async (name: string) => (await scan(fixture(`race-002/${name}`))).filter((f) => f.ruleId === "RACE-002");

describe("RACE-002: deduction after the paid LLM call (Tier 3)", () => {
  it("flags a credit deduction that runs after the provider call", async () => {
    const [finding, ...rest] = await race002("vulnerable");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ severity: "low", file: "app/api/chat/route.ts", line: 10 });
  });

  it("accepts deducting before the call", async () => {
    expect(await race002("safe")).toEqual([]);
  });
});
