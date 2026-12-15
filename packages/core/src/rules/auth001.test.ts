import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";

const auth001 = async (name: string) => (await scan(fixture(`auth-001/${name}`))).filter((f) => f.ruleId === "AUTH-001");

describe("AUTH-001: admin gating only in client code", () => {
  it("flags an admin page gated in the browser whose tables and RPCs any signed-in user can reach", async () => {
    const [finding, ...rest] = await auth001("vulnerable");

    expect(rest).toEqual([]);
    expect(finding).toMatchObject({ severity: "high", confidence: "medium", file: "src/pages/Admin.tsx", line: 7 });
    expect(finding?.message).toContain("orders");
    expect(finding?.message).toContain("admin_list_users");
    expect(finding?.fix?.type).toBe("sql");
  });

  it("accepts admin data protected by a role check in the policy and the RPC", async () => {
    expect(await auth001("safe")).toEqual([]);
  });

  it("does not fire when the admin data is owner-scoped or the RPC is not callable by signed-in users", async () => {
    expect(await auth001("must-not-fire")).toEqual([]);
  });
});
