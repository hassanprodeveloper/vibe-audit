import { describe, expect, it } from "vitest";
import { scanFor } from "../sql-test-helpers.js";
import { fixture } from "../test-helpers.js";

const run = (name: string) => scanFor(fixture(`supa-005/${name}`), "SUPA-005");

describe("SUPA-005: unsafe SECURITY DEFINER functions and views", () => {
  it("flags a SECURITY DEFINER function without a pinned search_path", async () => {
    const findings = await run("vulnerable-function");

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "high", file: "supabase/migrations/20250101000000_fn.sql", line: 1 });
    expect(findings[0]?.fix?.code).toBe("alter function public.get_plan(uuid) set search_path = '';");
  });

  it("flags a view over an RLS table that lacks security_invoker", async () => {
    const findings = await run("vulnerable-view");

    expect(findings).toHaveLength(1);
    expect(findings[0]?.line).toBe(4);
    expect(findings[0]?.fix?.code).toBe("alter view public.order_totals set (security_invoker = true);");
  });

  it.each([
    "safe-function-pinned",
    "safe-function-altered",
    "safe-function-invoker",
    "safe-view-invoker",
    "safe-view-altered",
    "safe-view-over-open-table",
  ])("does not flag %s", async (name) => {
    expect(await run(name)).toEqual([]);
  });
});
