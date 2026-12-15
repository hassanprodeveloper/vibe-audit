import { describe, expect, it } from "vitest";
import { fixture } from "../test-helpers.js";
import { analyzeProject } from "./index.js";

async function handler(name: string) {
  const facts = await analyzeProject(fixture(name));
  const h = facts.handlers[0];
  if (!h) throw new Error("no handler");
  return h;
}

describe("handler facts", () => {
  it("records calls in source order and resolves one hop into an imported helper", async () => {
    const h = await handler("facts/calls");

    const names = h.calls.map((c) => c.callee);
    expect(names.indexOf("requireUser")).toBeLessThan(names.indexOf("req.json"));
    const getUser = h.calls.find((c) => c.name === "getUser");
    expect(getUser).toMatchObject({ via: "requireUser", file: "lib/auth.ts" });
    expect(h.calls.find((c) => c.name === "requireUser")?.importedFrom).toBe("@/lib/auth");
  });

  it("records supabase db operations with table, op, props and error bindings", async () => {
    const h = await handler("facts/calls");

    const ops = h.dbOps.map((o) => `${o.op}:${o.table}`);
    expect(ops).toEqual(["select:wallets", "update:wallets"]);
    const update = h.dbOps[1]!;
    expect(update.props).toMatchObject([{ key: "credits", fromBody: true }]);
    expect(h.dbOps[0]!.boundNames).toEqual(["row", "error"]);
    expect(h.dbOps[0]!.resultNames).toContain("row");
  });

  it("tracks request body fields and taint, but not catalog lookups", async () => {
    const h = await handler("facts/calls");

    expect(h.bodyFields.map((f) => f.name)).toEqual(expect.arrayContaining(["plan", "cost", "userId"]));
    const spread = h.calls.find((c) => c.name === "missing");
    expect(spread?.argsFromBody).toEqual([true]);
  });

  it("reads env names, strings and flags floating promise chains", async () => {
    const h = await handler("facts/calls");

    expect(h.envReads.map((e) => e.name)).toEqual(expect.arrayContaining(["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY"]));
    const floating = h.calls.filter((c) => c.floating).map((c) => c.name);
    expect(floating).toContain("fire");
    expect(h.calls.find((c) => c.name === "update")?.floating).toBe(false);
  });

  it("records unresolved local imports so rules can downgrade confidence", async () => {
    const h = await handler("facts/calls");

    expect(h.unresolved).toEqual(["missing from ../../../lib/missing"]);
  });

  it("records error branches that do not exit and the response status", async () => {
    const h = await handler("facts/calls");

    expect(h.errorBranches).toMatchObject([{ condition: "error", exits: false }]);
    expect(h.responses.at(-1)?.status).toBe(200);
  });
});
