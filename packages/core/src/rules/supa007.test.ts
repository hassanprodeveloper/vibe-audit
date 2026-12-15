import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const supa007 = async (name: string) => (await scan(fixture(name))).filter((f) => f.ruleId === "SUPA-007");

describe("SUPA-007: user id taken from the request body", () => {
  it("flags a body-supplied user id used with a service-role client in Edge, Next and TanStack handlers", async () => {
    const findings = await supa007("supa-007/vulnerable");

    expect(findings.map((f) => f.file)).toEqual([
      "app/api/checkout/route.ts",
      "src/server/notes.server.ts",
      "supabase/functions/export-flipbook/index.ts",
    ]);
    expect(findings.every((f) => f.severity === "high" && f.fix?.type === "ts")).toBe(true);
  });

  it("accepts a user id compared against the verified user, session-derived ids and RLS-scoped clients", async () => {
    expect(await supa007("supa-007/safe")).toEqual([]);
  });
});
