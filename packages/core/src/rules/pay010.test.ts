import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay010 = async (name: string) => (await scan(fixture(`pay-010/${name}`))).filter((f) => f.ruleId === "PAY-010");

describe("PAY-010: webhook environment chosen by request data (Tier 3)", () => {
  it("downgrades Lovable's managed ?env=sandbox|live shape to Info when the environment is stored with the grant", async () => {
    const [finding, ...rest] = await pay010("managed");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ file: "src/routes/api/public/payments/webhook.ts", line: 9, severity: "low" });
    expect(finding?.message).toMatch(/^Info:/);
  });

  it("flags medium only when sandbox events can grant live entitlements", async () => {
    const [finding] = await pay010("escalated");

    expect(finding).toMatchObject({ severity: "medium", line: 9 });
    expect(finding?.message).not.toMatch(/^Info:/);
    expect(finding?.message).toContain("sandbox");
  });

  it("ignores environments chosen by deployment configuration", async () => {
    expect(await pay010("must-not-fire")).toEqual([]);
  });
});
