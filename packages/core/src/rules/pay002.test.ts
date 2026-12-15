import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay002 = async (name: string) => (await scan(fixture(`pay-002/${name}`))).filter((f) => f.ruleId === "PAY-002");

describe("PAY-002: body parsed before verification (Tier 3)", () => {
  it("flags a webhook that parses the JSON body before constructEvent", async () => {
    const [finding, ...rest] = await pay002("vulnerable");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ severity: "low", file: "app/api/webhook/route.ts", line: 6 });
    expect(finding?.fix?.code).toContain("req.text()");
  });

  it("accepts reading the raw text, verifying, then parsing", async () => {
    expect(await pay002("safe")).toEqual([]);
  });
});
