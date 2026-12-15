import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanLive } from "./scan-live.js";
import { testDb } from "./test-db.js";

const project = async (migration: string): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), "scan-live-"));
  await mkdir(join(root, "supabase", "migrations"), { recursive: true });
  await writeFile(join(root, "supabase", "migrations", "20260101000000_init.sql"), migration);
  return root;
};

describe("scanLive", () => {
  it("returns live-tagged rule findings and drift findings, plus splinter lints as warnings", async () => {
    const root = await project("create table public.notes (id int); alter table public.notes enable row level security;");
    const db = await testDb("create table public.notes (id int); create table public.extra (id int);");
    const { findings, diagnostics } = await scanLive({ root, db, allowPrivilegedRole: true });
    expect(findings.map((f) => f.ruleId).sort()).toEqual(["DRIFT-002", "DRIFT-004", "SUPA-001", "SUPA-001"]);
    expect(findings.every((f) => f.source === "live")).toBe(true);
    expect(diagnostics.map((d) => [d.code, d.severity])).toContainEqual(["SPLINTER-rls_disabled_in_public", "warning"]);
  });

  it("refuses a privileged role unless allowed", async () => {
    const root = await project("select 1;");
    await expect(scanLive({ root, db: await testDb() })).rejects.toThrow(/--allow-privileged-role/);
  });
});
