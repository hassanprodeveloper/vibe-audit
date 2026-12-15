import { describe, expect, it } from "vitest";
import { liveFindings } from "./findings.js";
import { introspect } from "./introspect.js";
import { testDb } from "./test-db.js";

const privileged = { allowPrivilegedRole: true };

describe("introspect: tables", () => {
  it("reads tables, columns, RLS and grants into the same Schema model rules already use", async () => {
    const db = await testDb(`
      create table public.notes (id uuid primary key, user_id uuid, body text);
      create table public.locked (id uuid primary key);
      alter table public.locked enable row level security;
    `);
    const schema = await introspect(db, privileged);
    const notes = schema.tables.find((t) => t.name === "notes")!;
    expect(notes.columns).toEqual(["id", "user_id", "body"]);
    expect(notes.rlsEnabled).toBe(false);
    expect([...notes.acl.anon].sort()).toEqual(["delete", "insert", "select", "update"]);
    expect(schema.tables.find((t) => t.name === "locked")!.rlsEnabled).toBe(true);
    expect(schema.exposedSchemas).toEqual(["public"]);

    const findings = liveFindings(schema);
    expect(findings.map((f) => [f.ruleId, f.source])).toEqual([["SUPA-001", "live"]]);
    expect(findings[0]!.message).toContain("public.notes");
  });
});
