import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const next003 = async (name: string) => (await scan(fixture(`next-003/${name}`))).filter((f) => f.ruleId === "NEXT-003");

describe("NEXT-003: mass assignment with a service-role client", () => {
  it("flags .update(body) and .insert({ ...body }) in route handlers that use the service role", async () => {
    const findings = await next003("vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual(["app/api/orders/route.ts:7", "app/api/profile/route.ts:7"]);
    expect(findings.every((f) => f.severity === "high" && f.fix?.type === "ts")).toBe(true);
    expect(findings[1]?.message).toContain("profiles");
  });

  it("accepts a field allow-list, schema-parsed input and non-service-role clients", async () => {
    expect(await next003("safe")).toEqual([]);
  });
});
