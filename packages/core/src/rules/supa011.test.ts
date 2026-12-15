import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

const run = (name: string) => scanFor(fixture(`supa-011/${name}`), "SUPA-011");

describe("SUPA-011: RPC called from code but not defined in committed SQL", () => {
  it("flags .rpc() calls in src and supabase/functions to functions no migration defines", async () => {
    const findings = await run("vulnerable");

    expect(findings.map((f) => [f.file, f.line, f.severity])).toEqual([
      ["src/hooks/useCredits.ts", 5, "medium"],
      ["supabase/functions/balance/index.ts", 5, "medium"],
    ]);
    expect(findings[0]?.message).toContain("use_credits");
    expect(findings[1]?.message).toContain("get_balance");
    expect(findings[0]?.fix?.code).toContain("public.use_credits");
  });

  it("does not flag RPCs defined in any migration, dynamic names or commented-out calls", async () => {
    expect(await run("safe")).toEqual([]);
  });

  it("respects final state: a function a later migration dropped is missing", async () => {
    const findings = await run("dropped-function");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.message).toContain("add_credits");
  });

  it("reports one finding when the project calls Supabase but commits no migrations", async () => {
    const findings = await run("no-migrations");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "medium", confidence: "medium", file: "src/useCredits.ts" });
    expect(findings[0]?.message).toContain("no migrations");
  });

  it("stays quiet for a project that does not use Supabase", async () => {
    expect(await run("safe-no-supabase")).toEqual([]);
  });

  it("accepts source files from the caller instead of reading the disk", async () => {
    const findings = await scan(fixture("supa-011/safe"), {
      sourceFiles: [{ path: "src/a.ts", text: "const x = await supabase.rpc('not_defined');" }],
    });

    expect(findings.filter((f) => f.ruleId === "SUPA-011").map((f) => f.file)).toEqual(["src/a.ts"]);
  });
});
