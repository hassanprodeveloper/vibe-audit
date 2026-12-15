import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const pay007 = async (name: string) => (await scan(fixture(`pay-007/${name}`))).filter((f) => f.ruleId === "PAY-007");

describe("PAY-007: hardcoded or client-exposed whsec_ (Tier 3)", () => {
  it("flags a hardcoded signing secret and a public-prefixed webhook secret variable, redacted", async () => {
    const findings = await pay007("vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual(["src/client-env.ts:1", "src/hook.ts:1"]);
    expect(findings.every((f) => f.severity === "critical")).toBe(true);
    expect(JSON.stringify(findings)).not.toContain("XXXXXXXX");
    expect(findings[1]?.message).toContain("whse...XX");
  });

  it("accepts env reads and placeholders", async () => {
    expect(await pay007("safe")).toEqual([]);
  });
});
