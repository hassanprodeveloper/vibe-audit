import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scan } from "../index.js";
import { fixture } from "../test-helpers.js";
import { getRuleMetadata, referencesFor, ruleMetadata } from "./metadata.js";

const PRD_RULE_IDS = [
  "SUPA-008", "SUPA-009", "SUPA-002", "SUPA-001", "SUPA-003", "SUPA-011",
  "PAY-001", "PAY-003", "PAY-006", "PAY-009", "PAY-008", "PAY-005",
  "RACE-001", "RACE-005", "RACE-003", "RACE-002", "RACE-004",
  "EDGE-001", "EDGE-003", "SUPA-007", "LLM-001", "LLM-003", "LLM-002", "LLM-004",
  "SEC-001", "SEC-006", "SEC-004", "SEC-002", "SEC-005",
  "SUPA-005", "SUPA-012", "NEXT-002", "NEXT-003", "NEXT-001", "AUTH-001", "AUTH-002",
  "INPUT-001", "PAY-004", "PAY-002", "PAY-007", "PAY-010",
];

function fixtureDirs(): string[] {
  const root = fixture("");
  const out: string[] = [];
  for (const top of readdirSync(root)) {
    const dir = join(root, top);
    if (!statSync(dir).isDirectory()) continue;
    const children = readdirSync(dir).filter((c) => statSync(join(dir, c)).isDirectory() && c !== "supabase");
    if (readdirSync(dir).includes("supabase") || children.length === 0) out.push(top);
    else out.push(...children.map((c) => `${top}/${c}`));
  }
  return out;
}

describe("rule metadata", () => {
  it("covers every rule ID in PRD section 7", () => {
    for (const id of PRD_RULE_IDS) expect(getRuleMetadata(id), id).toBeDefined();
  });

  it("has unique IDs and complete fields", () => {
    expect(new Set(ruleMetadata.map((m) => m.id)).size).toBe(ruleMetadata.length);
    for (const m of ruleMetadata) {
      expect(m.title.length, m.id).toBeGreaterThan(0);
      expect(m.description.length, m.id).toBeGreaterThan(0);
      expect(m.whyItMatters.length, m.id).toBeGreaterThan(0);
    }
  });

  it("has metadata for every rule that produces findings on the fixtures", { timeout: 60_000 }, async () => {
    const seen = new Set<string>();
    for (const dir of fixtureDirs()) for (const f of await scan(fixture(dir))) seen.add(f.ruleId);
    expect(seen.size).toBeGreaterThan(0);
    for (const id of seen) expect(getRuleMetadata(id)?.implemented, id).toBe(true);
  });

  it("builds reference links from the standards mapping", () => {
    expect(referencesFor("SUPA-008")).toContain("CWE-862: https://cwe.mitre.org/data/definitions/862.html");
    expect(referencesFor("NOPE-1")).toEqual([]);
  });
});
