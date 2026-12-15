import { describe, expect, it } from "vitest";
import { applyBaseline, createBaseline, fingerprint, parseBaseline, type Finding } from "./index.js";

const f = (ruleId: string, file: string, line: number, message = "Function public.add_credits is exposed"): Finding => ({
  ruleId, severity: "critical", confidence: "high", file, line, message,
});

describe("fingerprint", () => {
  it("ignores line numbers and message whitespace/case, but not rule, file or message content", () => {
    const base = fingerprint(f("SUPA-008", "a.sql", 3));
    expect(fingerprint(f("SUPA-008", "a.sql", 99))).toBe(base);
    expect(fingerprint(f("SUPA-008", "a.sql", 3, "  function PUBLIC.add_credits   is exposed "))).toBe(base);
    expect(fingerprint(f("SUPA-009", "a.sql", 3))).not.toBe(base);
    expect(fingerprint(f("SUPA-008", "b.sql", 3))).not.toBe(base);
    expect(fingerprint(f("SUPA-008", "a.sql", 3, "Function public.other is exposed"))).not.toBe(base);
  });
});

describe("baseline", () => {
  it("lets baselined findings pass and reports new ones", () => {
    const old = f("SUPA-008", "a.sql", 3);
    const baseline = createBaseline([old]);
    const result = applyBaseline([f("SUPA-008", "a.sql", 40), f("SUPA-009", "b.sql", 1)], baseline);
    expect(result.baselined.map((x) => x.ruleId)).toEqual(["SUPA-008"]);
    expect(result.new.map((x) => x.ruleId)).toEqual(["SUPA-009"]);
  });

  it("treats duplicates as a multiset, so a second identical finding is new", () => {
    const baseline = createBaseline([f("SUPA-008", "a.sql", 3)]);
    const result = applyBaseline([f("SUPA-008", "a.sql", 3), f("SUPA-008", "a.sql", 30)], baseline);
    expect(result.baselined).toHaveLength(1);
    expect(result.new).toHaveLength(1);
  });

  it("round-trips through JSON and is deterministic", () => {
    const a = createBaseline([f("SUPA-009", "b.sql", 1), f("SUPA-008", "a.sql", 3)]);
    const b = createBaseline([f("SUPA-008", "a.sql", 9), f("SUPA-009", "b.sql", 5)]);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(parseBaseline(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });

  it("rejects malformed baselines", () => {
    expect(() => parseBaseline({ version: 2 })).toThrow(/baseline/);
    expect(() => parseBaseline({ version: 1, fingerprints: [1] })).toThrow(/baseline/);
  });
});
