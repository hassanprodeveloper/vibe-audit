import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderRuleDoc, ruleMetadata } from "@hassanprodeveloper/core";

const repo = (p: string): string => fileURLToPath(new URL(`../${p}`, import.meta.url));
const fixtureDirFor = (id: string): string | undefined => {
  const dir = `fixtures/${id.toLowerCase()}`;
  return existsSync(repo(dir)) ? dir : undefined;
};

describe("docs/rules", () => {
  it("has one page per rule that matches the generator (run with UPDATE_RULE_DOCS=1 to regenerate)", () => {
    if (process.env.UPDATE_RULE_DOCS === "1") mkdirSync(repo("docs/rules"), { recursive: true });
    for (const rule of ruleMetadata) {
      const expected = renderRuleDoc(rule, rule.implemented ? fixtureDirFor(rule.id) : undefined);
      const path = repo(`docs/rules/${rule.id}.md`);
      if (process.env.UPDATE_RULE_DOCS === "1") writeFileSync(path, expected);
      expect(existsSync(path), `${rule.id}.md exists`).toBe(true);
      expect(readFileSync(path, "utf8"), `${rule.id}.md is up to date`).toBe(expected);
    }
  });

  it("is linked from the README rule table", () => {
    const readme = readFileSync(repo("README.md"), "utf8");
    for (const rule of ruleMetadata) expect(readme, rule.id).toContain(`docs/rules/${rule.id}.md`);
  });
});
