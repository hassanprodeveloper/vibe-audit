import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { applyConfig, getRuleMetadata, ruleMetadata, scan, type Severity } from "@hassanprodeveloper/core";

const repo = (p: string): string => fileURLToPath(new URL(`../${p}`, import.meta.url));

interface Seeded { ruleId: string; file: string }
interface Expected {
  vulnerable: { path: string; seeded: Seeded[]; pending: (Seeded & { reason: string })[]; excluded: { ruleId: string; reason: string }[] };
  fixed: { path: string; maxSeverity: Severity; expected: Seeded[]; residual: (Seeded & { severity: Severity; reason: string })[] };
}
const expected: Expected = JSON.parse(readFileSync(repo("examples/expected-findings.json"), "utf8"));
const RANK: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 };
const key = (f: { ruleId: string; file: string }): string => `${f.ruleId} ${f.file}`;

/** Every rule enabled, including Tier 3 rules that are off by default. */
const scanAll = async (path: string) => applyConfig(await scan(repo(path)), {}, { allRules: true });

describe("example apps", () => {
  it("the vulnerable app yields every seeded rule at its file (100% seeded recall, all rules enabled)", async () => {
    const found = new Set((await scanAll(expected.vulnerable.path)).map(key));
    expect(expected.vulnerable.seeded.filter((s) => !found.has(key(s))), "seeded findings the scanner did not report").toEqual([]);
  }, 60_000);

  it("seeds every implemented rule, or documents why it is excluded", () => {
    const covered = new Set([...expected.vulnerable.seeded, ...expected.vulnerable.pending, ...expected.vulnerable.excluded].map((s) => s.ruleId));
    const unseeded = ruleMetadata.filter((r) => r.implemented && !covered.has(r.id));
    expect(unseeded.map((r) => r.id), "implemented rules with no seeded issue or exclusion").toEqual([]);
  });

  it("the default scan hides Tier 3 rules that are off by default, and all-rules shows them", async () => {
    const raw = await scan(repo(expected.vulnerable.path));
    const hiddenIds = new Set(ruleMetadata.filter((r) => !r.defaultEnabled).map((r) => r.id));
    const seededHidden = expected.vulnerable.seeded.filter((s) => hiddenIds.has(s.ruleId));
    expect(seededHidden.length, "at least one off-by-default rule is seeded").toBeGreaterThan(0);
    const defaults = new Set(applyConfig(raw, {}).map((f) => f.ruleId));
    for (const id of hiddenIds) expect(defaults.has(id), `${id} hidden by default`).toBe(false);
    const all = new Set(applyConfig(raw, {}, { allRules: true }).map(key));
    for (const s of seededHidden) expect(all.has(key(s)), `${s.ruleId} shown with all rules`).toBe(true);
  }, 60_000);

  it("pending rules that have since been implemented must move to seeded", async () => {
    const found = new Set((await scanAll(expected.vulnerable.path)).map(key));
    for (const p of expected.vulnerable.pending) {
      if (getRuleMetadata(p.ruleId)?.implemented) {
        expect(found.has(key(p)), `${p.ruleId} is implemented: move it from pending to seeded`).toBe(true);
      }
    }
  }, 60_000);

  it("the fixed app has no finding at or above medium (all rules enabled) and only documented residuals", async () => {
    const findings = await scanAll(expected.fixed.path);
    const serious = findings.filter((f) => RANK[f.severity] >= RANK.medium);
    expect(serious.map((f) => `${f.severity} ${f.ruleId} ${f.file}:${f.line}`)).toEqual([]);
    const allowed = new Set([...expected.fixed.expected, ...expected.fixed.residual].map(key));
    expect(findings.filter((f) => !allowed.has(key(f))).map((f) => `${f.ruleId} ${f.file}:${f.line}`)).toEqual([]);
  }, 60_000);
});
