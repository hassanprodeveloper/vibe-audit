import { describe, expect, it } from "vitest";
import { applyConfig, parseConfig, type Finding } from "./index.js";

const f = (ruleId: string, file: string, severity: Finding["severity"] = "high"): Finding => ({
  ruleId, severity, confidence: "high", file, line: 1, message: ruleId,
});

describe("parseConfig", () => {
  it("accepts a valid config", () => {
    expect(parseConfig({ rules: { "SUPA-008": { severity: "low" } }, ignore: ["a/**"], profile: "lovable" })).toEqual({
      rules: { "SUPA-008": { severity: "low" } }, ignore: ["a/**"], profile: "lovable",
    });
  });

  it("rejects unknown severities, profiles and shapes with a readable error", () => {
    expect(() => parseConfig({ rules: { X: { severity: "urgent" } } })).toThrow(/severity/);
    expect(() => parseConfig({ profile: "rails" })).toThrow(/profile/);
    expect(() => parseConfig({ ignore: "a" })).toThrow(/ignore/);
    expect(() => parseConfig(null)).toThrow(/object/);
  });
});

describe("applyConfig", () => {
  it("drops disabled rules", () => {
    const out = applyConfig([f("A", "x.sql"), f("B", "x.sql")], { rules: { A: { enabled: false } } });
    expect(out.map((x) => x.ruleId)).toEqual(["B"]);
  });

  it("overrides severity", () => {
    const [out] = applyConfig([f("A", "x.sql", "critical")], { rules: { A: { severity: "low" } } });
    expect(out?.severity).toBe("low");
  });

  it("drops findings in files matching ignore globs", () => {
    const out = applyConfig(
      [f("A", "supabase/migrations/old/1.sql"), f("A", "supabase/migrations/new/2.sql"), f("A", "src/a.ts")],
      { ignore: ["supabase/migrations/old/**", "src/*.ts"] },
    );
    expect(out.map((x) => x.file)).toEqual(["supabase/migrations/new/2.sql"]);
  });

  it("re-sorts after a severity override", () => {
    const out = applyConfig([f("A", "a.sql", "critical"), f("B", "b.sql", "high")], { rules: { A: { severity: "low" } } });
    expect(out.map((x) => x.ruleId)).toEqual(["B", "A"]);
  });
});
