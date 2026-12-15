import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

describe("Supabase rules are profile-conditional", () => {
  it("raises no Supabase findings on a TanStack project that does not use Supabase", async () => {
    expect((await scan(fixture("profiles/tanstack-no-supabase"))).filter((f) => f.ruleId.startsWith("SUPA-"))).toEqual([]);
  });

  it("replays drizzle/migrations into the schema when the project uses Supabase", async () => {
    const findings = await scan(fixture("profiles/drizzle-supabase"));
    expect(findings.some((f) => f.ruleId === "SUPA-001" && f.file === "drizzle/migrations/0000_init.sql")).toBe(true);
  });
});
