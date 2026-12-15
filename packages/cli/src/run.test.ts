import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { run } from "./run.js";

const fixture = (name: string): string => fileURLToPath(new URL(`../../../fixtures/${name}`, import.meta.url));

async function cli(...argv: string[]) {
  let stdout = "";
  let stderr = "";
  const code = await run(argv, { stdout: (s) => (stdout += s), stderr: (s) => (stderr += s), cwd: process.cwd() });
  return { code, stdout, stderr };
}

/** A writable copy of a fixture project. */
async function project(name: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "va-cli-"));
  await cp(fixture(name), dir, { recursive: true });
  return dir;
}

const MIGRATION = "supabase/migrations/20250101000000_credits.sql";

describe("scan", () => {
  it("prints a pretty report and exits 1 when there are findings", async () => {
    const r = await cli("scan", fixture("supa-008/vulnerable"));
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/CRITICAL\s+SUPA-008/);
    expect(r.stdout).toMatch(/Risk score: 10/);
  });

  it("exits 0 and says so for a clean project", async () => {
    const r = await cli("scan", fixture("supa-008/safe"));
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/No findings/);
  });

  it("emits the JSON report with --format json", async () => {
    const r = await cli("scan", fixture("supa-008/vulnerable"), "--format", "json");
    const report = JSON.parse(r.stdout);
    expect(report.schemaVersion).toBe(1);
    expect(report.findings[0]).toMatchObject({ ruleId: "SUPA-008", severity: "critical", file: MIGRATION, line: 6 });
    expect(r.code).toBe(1);
  });

  it("emits SARIF and Markdown", async () => {
    expect(JSON.parse((await cli("scan", fixture("supa-008/vulnerable"), "--format", "sarif")).stdout).version).toBe("2.1.0");
    expect((await cli("scan", fixture("supa-008/vulnerable"), "--format", "markdown")).stdout).toMatch(/## Executive summary/);
  });

  it("writes output to a file with --output", async () => {
    const out = join(await mkdtemp(join(tmpdir(), "va-out-")), "r.sarif");
    const r = await cli("scan", fixture("supa-008/vulnerable"), "--format", "sarif", "--output", out);
    expect(r.stdout).toBe("");
    expect(JSON.parse(await readFile(out, "utf8")).runs).toHaveLength(1);
  });

  it("is deterministic across runs", async () => {
    const a = await cli("scan", fixture("supa-009/vulnerable"), "--format", "json");
    const b = await cli("scan", fixture("supa-009/vulnerable"), "--format", "json");
    expect(a.stdout).toBe(b.stdout);
  });

  it("exits 2 for an unreadable path, an unknown format and an invalid --fail-on", async () => {
    expect((await cli("scan", "/definitely/not/here")).code).toBe(2);
    expect((await cli("scan", fixture("supa-008/safe"), "--format", "xml")).code).toBe(2);
    expect((await cli("scan", fixture("supa-008/safe"), "--fail-on", "urgent")).code).toBe(2);
  });

  it("reports unparsable SQL statements per statement, still prints findings and exits 2", async () => {
    const r = await cli("scan", fixture("sql-parse-error"), "--format", "json");
    const report = JSON.parse(r.stdout);
    expect(r.code).toBe(2);
    expect(report.findings).toHaveLength(1);
    expect(report.diagnostics[0]).toMatchObject({ code: "sql-parse-error", line: 6 });
  });
});

describe("--fail-on", () => {
  it("exits 0 when all findings are below the threshold and 1 when at or above", async () => {
    const dir = await project("supa-008/vulnerable");
    await writeFile(join(dir, "vibe-sentinel.config.json"), JSON.stringify({ rules: { "SUPA-008": { severity: "medium" } } }));
    expect((await cli("scan", dir, "--fail-on", "high")).code).toBe(0);
    expect((await cli("scan", dir, "--fail-on", "medium")).code).toBe(1);
    expect((await cli("scan", dir, "--fail-on", "none")).code).toBe(0);
  });
});

describe("config file", () => {
  it("disables rules and applies ignore globs", async () => {
    const dir = await project("supa-008/vulnerable");
    await writeFile(join(dir, "vibe-sentinel.config.json"), JSON.stringify({ rules: { "SUPA-008": { enabled: false } } }));
    expect((await cli("scan", dir)).code).toBe(0);
    await writeFile(join(dir, "vibe-sentinel.config.json"), JSON.stringify({ ignore: ["supabase/migrations/**"] }));
    expect((await cli("scan", dir)).code).toBe(0);
  });

  it("reports severity overrides in the output", async () => {
    const dir = await project("supa-008/vulnerable");
    await writeFile(join(dir, "vibe-sentinel.config.json"), JSON.stringify({ rules: { "SUPA-008": { severity: "low" } } }));
    expect(JSON.parse((await cli("scan", dir, "--format", "json")).stdout).findings[0].severity).toBe("low");
  });

  it("exits 2 on an invalid config", async () => {
    const dir = await project("supa-008/vulnerable");
    await writeFile(join(dir, "vibe-sentinel.config.json"), JSON.stringify({ rules: { "SUPA-008": { severity: "urgent" } } }));
    const r = await cli("scan", dir);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/vibe-sentinel.config.json/);
  });

  it("accepts an explicit --config path", async () => {
    const dir = await project("supa-008/vulnerable");
    const cfg = join(dir, "custom.json");
    await writeFile(cfg, JSON.stringify({ rules: { "SUPA-008": { enabled: false } } }));
    expect((await cli("scan", dir, "--config", cfg)).code).toBe(0);
  });
});

describe("inline suppressions", () => {
  async function withComment(comment: string): Promise<string> {
    const dir = await project("supa-008/vulnerable");
    const file = join(dir, MIGRATION);
    const text = await readFile(file, "utf8");
    await writeFile(file, text.replace("create or replace function", `${comment}\ncreate or replace function`));
    return dir;
  }

  it("suppresses a finding when a reason is given", async () => {
    const dir = await withComment("-- vibe-sentinel-ignore SUPA-008 only called by the nightly job");
    const r = await cli("scan", dir, "--format", "json");
    expect(JSON.parse(r.stdout).findings).toEqual([]);
    expect(r.code).toBe(0);
  });

  it("reports a suppression without a reason and keeps the finding", async () => {
    const dir = await withComment("-- vibe-sentinel-ignore SUPA-008");
    const r = await cli("scan", dir, "--format", "json");
    expect(JSON.parse(r.stdout).findings.map((f: { ruleId: string }) => f.ruleId).sort()).toEqual(["SUPA-008", "SUPPRESSION-001"]);
    expect(r.code).toBe(1);
  });
});

describe("baseline", () => {
  it("writes a baseline, then only new findings fail", async () => {
    const dir = await project("supa-008/vulnerable");
    const baseline = join(dir, "baseline.json");
    const written = await cli("scan", dir, "--write-baseline", baseline);
    expect(written.code).toBe(0);
    expect(JSON.parse(await readFile(baseline, "utf8")).fingerprints).toHaveLength(1);

    expect((await cli("scan", dir, "--baseline", baseline)).code).toBe(0);

    await writeFile(
      join(dir, "supabase/migrations/20250202000000_more.sql"),
      "create or replace function public.grant_credits(p_id uuid, p_n integer) returns void language plpgsql security definer set search_path = '' as $$ begin update public.profiles set credits = credits + p_n where id = p_id; end; $$;\n",
    );
    const r = await cli("scan", dir, "--baseline", baseline, "--format", "json");
    const report = JSON.parse(r.stdout);
    expect(r.code).toBe(1);
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0].file).toBe("supabase/migrations/20250202000000_more.sql");
  });

  it("exits 2 for a missing or malformed baseline", async () => {
    const dir = await project("supa-008/vulnerable");
    expect((await cli("scan", dir, "--baseline", join(dir, "nope.json"))).code).toBe(2);
    await writeFile(join(dir, "bad.json"), "{}");
    expect((await cli("scan", dir, "--baseline", join(dir, "bad.json"))).code).toBe(2);
  });
});

describe("report", () => {
  async function jsonOf(dir: string): Promise<string> {
    const file = join(await mkdtemp(join(tmpdir(), "va-rep-")), "r.json");
    await writeFile(file, (await cli("scan", dir, "--format", "json")).stdout);
    return file;
  }

  it("renders a Markdown audit report from a JSON scan", async () => {
    const r = await cli("report", await jsonOf(fixture("supa-008/vulnerable")));
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/## Executive summary/);
  });

  it("compares before and after scans", async () => {
    const before = await jsonOf(fixture("supa-008/vulnerable"));
    const after = await jsonOf(fixture("supa-008/safe"));
    const r = await cli("report", "--before", before, "--after", after);
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/Risk score: 10 -> 0 \(-10\)/);
    expect(r.stdout).toMatch(/## Resolved \(1\)/);
  });

  it("exits 2 when an input is not a vibe-sentinel report", async () => {
    const bad = join(await mkdtemp(join(tmpdir(), "va-rep-")), "x.json");
    await writeFile(bad, "{}");
    expect((await cli("report", bad)).code).toBe(2);
    expect((await cli("report", "--before", bad)).code).toBe(2);
  });
});

describe("--gitleaks-report", () => {
  const project = fixture("sec-001/gitleaks-project");
  const report = (name: string): string => fixture(`sec-001/gitleaks-reports/${name}`);

  it("ingests a gitleaks JSON report as redacted SEC-001 findings", async () => {
    const r = await cli("scan", project, "--gitleaks-report", report("report.json"), "--format", "json");

    const findings = JSON.parse(r.stdout).findings;
    expect(r.code).toBe(1);
    expect(findings.map((f: { ruleId: string }) => f.ruleId)).toEqual(["SEC-001", "SEC-001", "SEC-001"]);
    expect(r.stdout).not.toMatch(/XXXXXXXX/);
  });

  it("exits 2 for a missing or invalid report", async () => {
    expect((await cli("scan", project, "--gitleaks-report", report("nope.json"))).code).toBe(2);
    expect((await cli("scan", project, "--gitleaks-report", join(project, "package.json"))).code).toBe(2);
  });
});

describe("Tier 3 rules (defaultEnabled)", () => {
  const ids = async (...args: string[]) => JSON.parse((await cli("scan", fixture("input-001/vulnerable"), "--format", "json", ...args)).stdout).findings.map((f: { ruleId: string }) => f.ruleId);

  it("hides Tier 3 findings by default and shows them with --all-rules", async () => {
    expect(await ids()).not.toContain("INPUT-001");
    expect(await ids("--all-rules")).toContain("INPUT-001");
  });

  it("shows a Tier 3 rule that the config enables", async () => {
    const dir = await project("input-001/vulnerable");
    await writeFile(join(dir, "vibe-sentinel.config.json"), JSON.stringify({ rules: { "INPUT-001": { enabled: true } } }));
    const r = await cli("scan", dir, "--format", "json");
    expect(JSON.parse(r.stdout).findings.map((f: { ruleId: string }) => f.ruleId)).toContain("INPUT-001");
  });
});
