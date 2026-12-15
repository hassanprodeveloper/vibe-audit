import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ruleMetadata } from "@hassanprodeveloper/core";

const readme = readFileSync(fileURLToPath(new URL("../README.md", import.meta.url)), "utf8");

describe("README rules table", () => {
  it("matches rule metadata for tier, severity and status", () => {
    for (const rule of ruleMetadata) {
      const row = readme.split("\n").find((l) => l.startsWith(`| [${rule.id}](`));
      expect(row, `${rule.id} row`).toBeDefined();
      const cells = row!.split("|").map((c) => c.trim());
      const tier = rule.id === "SUPPRESSION-001" ? "tool" : String(rule.tier);
      expect(cells[3], `${rule.id} tier`).toBe(tier);
      expect(cells[4], `${rule.id} severity`).toBe(rule.severity[0]!.toUpperCase() + rule.severity.slice(1));
      expect(cells[5], `${rule.id} status`).toBe(rule.implemented ? "Implemented" : "Planned");
    }
  });

  it("has the launch sections and links the sample report", () => {
    for (const h of ["## Sample audit", "## How this compares", "## Limitations", "## Responsible use"]) expect(readme).toContain(h);
    expect(readme).toContain("sample-audit-report.md");
  });
});
