import { describe, expect, it } from "vitest";
import { fixture } from "../test-helpers.js";
import { analyzeProject } from "./index.js";

const kinds = (facts: Awaited<ReturnType<typeof analyzeProject>>) =>
  facts.handlers.map((h) => `${h.kind}:${h.file}:${h.name}`);

describe("project discovery", () => {
  it("detects the next profile and finds route, pages-api and server-action handlers plus proxy.ts", async () => {
    const facts = await analyzeProject(fixture("facts/next"));

    expect(facts.profile).toBe("next");
    expect(kinds(facts)).toEqual([
      "server-action:app/actions.ts:buyCredits",
      "next-route:app/api/checkout/route.ts:POST",
      "next-route:app/api/checkout/route.ts:GET",
      "pages-api:pages/api/legacy.ts:default",
      "middleware:proxy.ts:proxy",
    ]);
  });

  it("detects the lovable profile and Deno Edge Functions, skipping _shared", async () => {
    const facts = await analyzeProject(fixture("facts/lovable"));

    expect(facts.profile).toBe("lovable");
    expect(kinds(facts)).toEqual(["edge-function:supabase/functions/chat/index.ts:chat"]);
    expect(facts.verifyJwt).toEqual({ chat: false });
  });

  it("detects TanStack Start server functions and server route handlers under the lovable profile", async () => {
    const facts = await analyzeProject(fixture("facts/tanstack"));

    expect(facts.profile).toBe("lovable");
    expect(kinds(facts)).toEqual([
      "tanstack-server:src/routes/api/hook.ts:POST",
      "tanstack-server:src/server/fns.ts:spend",
    ]);
  });

  it("detects the bolt profile from .bolt/prompt", async () => {
    const facts = await analyzeProject(fixture("facts/bolt"));

    expect(facts.profile).toBe("bolt");
    expect(kinds(facts)).toEqual(["edge-function:supabase/functions/stripe-webhook/index.ts:stripe-webhook"]);
  });
});

describe("profile detection (research/11 item 8)", () => {
  it.each([
    ["profiles/tanstack-config-pkg", "lovable-tanstack"],
    ["profiles/tanstack-project-json", "lovable-tanstack"],
    ["profiles/tanstack-start-files", "lovable-tanstack"],
    ["profiles/bolt-config", "bolt"],
  ])("%s is the %s profile", async (name, profile) => {
    expect((await analyzeProject(fixture(name))).profile).toBe(profile);
  });

  it("records whether the project uses Supabase, since 75 of 100 TanStack projects do not", async () => {
    expect((await analyzeProject(fixture("profiles/tanstack-supabase"))).hasSupabase).toBe(true);
    expect((await analyzeProject(fixture("profiles/tanstack-no-supabase"))).hasSupabase).toBe(false);
  });

  it("reads drizzle/migrations next to supabase/migrations", async () => {
    const facts = await analyzeProject(fixture("profiles/drizzle-supabase"));
    expect(facts.sqlFiles.map((f) => f.file)).toEqual(["drizzle/migrations/0000_init.sql"]);
  });
});
