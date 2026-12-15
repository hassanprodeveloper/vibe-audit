import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script without types
import { parseRules, render } from "../scripts/build-site-data.mjs";

describe("site/rules-data.js", () => {
  it("is in sync with the README rules table (run node scripts/build-site-data.mjs)", () => {
    const rules = parseRules(readFileSync("README.md", "utf8"));
    expect(rules.length).toBeGreaterThan(40);
    expect(readFileSync("site/rules-data.js", "utf8")).toBe(render(rules));
  });
});
