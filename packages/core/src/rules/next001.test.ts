import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const next001 = async (name: string) => (await scan(fixture(`next-001/${name}`))).filter((f) => f.ruleId === "NEXT-001");

describe("NEXT-001: Next.js version vulnerable to CVE-2025-29927", () => {
  it("flags an exact vulnerable version in package.json", async () => {
    const [finding, ...rest] = await next001("vulnerable");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ severity: "high", confidence: "high", file: "package.json", line: 4 });
    expect(finding?.message).toContain("15.2.3");
  });

  it("prefers the lockfile's resolved version over the manifest range", async () => {
    const [finding] = await next001("vulnerable-lockfile");

    expect(finding).toMatchObject({ confidence: "high", file: "package.json", line: 4 });
    expect(finding?.message).toContain("14.2.24");
    expect(finding?.message).toContain("14.2.25");
  });

  it("flags a range whose lower bound is vulnerable with medium confidence when no lockfile pins it", async () => {
    const [finding] = await next001("vulnerable-range");

    expect(finding?.confidence).toBe("medium");
    expect(finding?.message).toContain("13.5.9");
  });

  it("accepts fixed versions, including a range resolved to a fixed version by the lockfile", async () => {
    expect(await next001("safe")).toEqual([]);
    expect(await next001("safe-lockfile")).toEqual([]);
    expect(await next001("must-not-fire")).toEqual([]);
  });
});
