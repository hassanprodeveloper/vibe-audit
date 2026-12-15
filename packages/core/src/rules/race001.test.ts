import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const race001 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "RACE-001");

describe("RACE-001: read-then-write balance update outside an atomic statement", () => {
  it("flags select-then-update of a credit column in grant and spend paths", async () => {
    const findings = await race001("race-001/vulnerable");

    expect(findings.map((f) => [f.file, f.line])).toEqual([
      ["app/api/webhook/route.ts", 12],
      ["src/server/grant.server.ts", 8],
      ["supabase/functions/use-credit/index.ts", 8],
    ]);
    expect(findings.every((f) => f.severity === "high" && f.confidence === "medium" && f.fix?.type === "ts")).toBe(true);
  });

  it("accepts atomic RPCs, compare-and-swap updates, non-balance counters and unrelated tables", async () => {
    expect(await race001("race-001/safe")).toEqual([]);
  });
});
