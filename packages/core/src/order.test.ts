import { describe, expect, it } from "vitest";
import { sortFindings, type Finding } from "./index.js";

const f = (ruleId: string, severity: Finding["severity"], file: string, line: number): Finding => ({
  ruleId, severity, confidence: "high", file, line, message: ruleId,
});

describe("sortFindings", () => {
  it("orders by severity, then file, line and ruleId without mutating the input", () => {
    const input = [f("B", "low", "a.sql", 1), f("Z", "critical", "b.sql", 2), f("A", "critical", "b.sql", 2), f("Y", "critical", "a.sql", 9), f("X", "high", "a.sql", 1)];
    const copy = [...input];
    expect(sortFindings(input).map((x) => x.ruleId)).toEqual(["Y", "A", "Z", "X", "B"]);
    expect(input).toEqual(copy);
  });
});
