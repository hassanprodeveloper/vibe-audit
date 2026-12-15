import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const next002 = async (name: string) => (await scan(fixture(`next-002/${name}`))).filter((f) => f.ruleId === "NEXT-002");

describe("NEXT-002: auth only in middleware", () => {
  it("flags route handlers and Server Actions that rely on the middleware matcher alone", async () => {
    const findings = await next002("vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual(["app/actions.ts:5", "app/api/credits/route.ts:3"]);
    expect(findings.every((f) => f.severity === "high" && f.fix?.type === "ts")).toBe(true);
    expect(findings[0]?.message).toContain("Server Action");
  });

  it("accepts handlers and actions that authenticate for themselves", async () => {
    expect(await next002("safe")).toEqual([]);
  });

  it("honours allow-listed public routes and signed webhooks, and ignores projects without middleware auth", async () => {
    expect(await next002("must-not-fire")).toEqual([]);
    expect(await next002("no-middleware-auth")).toEqual([]);
  });
});
