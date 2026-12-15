import { describe, expect, it } from "vitest";
import { applySuppressions, type Finding } from "./index.js";

const f = (ruleId: string, file: string, line: number): Finding => ({
  ruleId, severity: "critical", confidence: "high", file, line, message: ruleId,
});
const sources = (map: Record<string, string>) => (file: string) => map[file];

describe("applySuppressions", () => {
  it("suppresses a SQL finding when the line above has a suppression with a reason", () => {
    const text = ["-- vibe-sentinel-ignore SUPA-008 called only from a trusted cron job", "create function x();"].join("\n");
    const out = applySuppressions([f("SUPA-008", "a.sql", 2)], sources({ "a.sql": text }));
    expect(out.findings).toEqual([]);
    expect(out.suppressed.map((x) => x.ruleId)).toEqual(["SUPA-008"]);
  });

  it("supports // comments in TypeScript and the same line", () => {
    const text = ["const a = 1; // vibe-sentinel-ignore PAY-001 verified upstream by gateway"].join("\n");
    expect(applySuppressions([f("PAY-001", "a.ts", 1)], sources({ "a.ts": text })).findings).toEqual([]);
  });

  it("skips blank lines between the comment and the finding", () => {
    const text = ["// vibe-sentinel-ignore PAY-001 reason here", "", "export const handler = 1;"].join("\n");
    expect(applySuppressions([f("PAY-001", "a.ts", 3)], sources({ "a.ts": text })).findings).toEqual([]);
  });

  it("does not suppress other rules or distant lines", () => {
    const text = ["-- vibe-sentinel-ignore SUPA-008 reason", "select 1;", "select 2;"].join("\n");
    const out = applySuppressions([f("SUPA-009", "a.sql", 2), f("SUPA-008", "a.sql", 3)], sources({ "a.sql": text }));
    expect(out.findings).toHaveLength(2);
  });

  it("keeps the finding and reports a suppression without a reason", () => {
    const text = ["-- vibe-sentinel-ignore SUPA-008", "create function x();"].join("\n");
    const out = applySuppressions([f("SUPA-008", "a.sql", 2)], sources({ "a.sql": text }));
    expect(out.findings.map((x) => x.ruleId).sort()).toEqual(["SUPA-008", "SUPPRESSION-001"]);
    expect(out.findings.find((x) => x.ruleId === "SUPPRESSION-001")).toMatchObject({ file: "a.sql", line: 1, severity: "medium" });
    expect(out.suppressed).toEqual([]);
  });

  it("reports a reasonless suppression even when it matches no finding", () => {
    const out = applySuppressions([], sources({ "a.ts": "// vibe-sentinel-ignore PAY-001\n" }), ["a.ts"]);
    expect(out.findings.map((x) => x.ruleId)).toEqual(["SUPPRESSION-001"]);
  });
});
