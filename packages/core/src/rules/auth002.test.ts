import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const auth002 = async (name: string) => (await scan(fixture(`auth-002/${name}`))).filter((f) => f.ruleId === "AUTH-002");

describe("AUTH-002: client-side credential comparison or localStorage auth flag", () => {
  it("flags hardcoded credential comparisons, public-env password checks and localStorage auth flags", async () => {
    const findings = await auth002("vulnerable");

    expect(findings.map((f) => `${f.file}:${f.line}`)).toEqual([
      "src/components/ProtectedRoute.tsx:4",
      "src/pages/Gate.tsx:2",
      "src/pages/Login.tsx:10",
      "src/pages/Login.tsx:11",
    ]);
    expect(findings.every((f) => f.severity === "high")).toBe(true);
  });

  it("never prints the hardcoded credential", async () => {
    expect(JSON.stringify(await auth002("vulnerable"))).not.toContain("letmein2024");
  });

  it("accepts server-side sign-in, password confirmation checks, input types and non-auth localStorage keys", async () => {
    expect(await auth002("must-not-fire")).toEqual([]);
  });
});
