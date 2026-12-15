import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { getRuleMetadata, ruleMetadata, scan, type Severity } from "@vibe-audit/core";

const repo = (p: string): string => fileURLToPath(new URL(`../${p}`, import.meta.url));

interface Seeded { ruleId: string; file: string }
interface Expected {
  vulnerable: { path: string; seeded: Seeded[]; pending: (Seeded & { reason: string })[] };
  fixed: { path: string; maxSeverity: Severity; expected: Seeded[]; residual: Seeded[] };
}
const expected: Expected = JSON.parse(readFileSync(repo("examples/expected-findings.json"), "utf8"));
const RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 };

describe("example apps", () => {
  it("the vulnerable app yields every seeded rule at its file (100% seeded recall)", async () => {
    const findings = await scan(repo(expected.vulnerable.path));
    const found = new Set(findings.map((f) => `${f.ruleId} ${f.file}`));
    const missed = expected.vulnerable.seeded.filter((s) => !found.has(`${s.ruleId} ${s.file}`));
    expect(missed, "seeded findings the scanner did not report").toEqual([]);
  }, 60_000);

  it("seeds every implemented rule (SUPPRESSION-001 is a tool rule and is exercised by its own tests)", () => {
    const seeded = new Set([...expected.vulnerable.seeded, ...expected.vulnerable.pending].map((s) => s.ruleId));
    const unseeded = ruleMetadata.filter((r) => r.implemented && r.id !== "SUPPRESSION-001" && !seeded.has(r.id));
    expect(unseeded.map((r) => r.id), "implemented rules with no seeded issue").toEqual([]);
  });

  it("pending rules that have since been implemented must move to seeded", async () => {
    const findings = await scan(repo(expected.vulnerable.path));
    const found = new Set(findings.map((f) => `${f.ruleId} ${f.file}`));
    for (const p of expected.vulnerable.pending) {
      if (getRuleMetadata(p.ruleId)?.implemented) {
        expect(found.has(`${p.ruleId} ${p.file}`), `${p.ruleId} is implemented: move it from pending to seeded`).toBe(true);
      }
    }
  }, 60_000);

  it("the fixed app has no finding at or above medium and only documented residuals", async () => {
    const findings = await scan(repo(expected.fixed.path));
    const serious = findings.filter((f) => RANK[f.severity] >= RANK.medium);
    expect(serious.map((f) => `${f.severity} ${f.ruleId} ${f.file}:${f.line}`)).toEqual([]);
    const allowed = new Set([...expected.fixed.expected, ...expected.fixed.residual].map((s) => `${s.ruleId} ${s.file}`));
    expect(findings.filter((f) => !allowed.has(`${f.ruleId} ${f.file}`)).map((f) => `${f.ruleId} ${f.file}:${f.line}`)).toEqual([]);
  }, 60_000);
});
