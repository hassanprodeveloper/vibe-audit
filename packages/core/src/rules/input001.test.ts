import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const input001 = async (name: string) => (await scan(fixture(`input-001/${name}`))).filter((f) => f.ruleId === "INPUT-001");

describe("INPUT-001: request JSON written straight to the database (Tier 3)", () => {
  it("flags handlers that insert or upsert the parsed request body with no validation", async () => {
    const findings = await input001("vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual(["app/api/notes/route.ts:6", "supabase/functions/save-post/index.ts:6"]);
    expect(findings.every((f) => f.severity === "low" && f.fix?.type === "ts")).toBe(true);
  });

  it("accepts schema-validated input and explicit field picking", async () => {
    expect(await input001("safe")).toEqual([]);
  });
});
