import { describe, expect, it } from "vitest";
import { calibration, getCalibration, SEVERITY_ANCHORS } from "./calibration.js";
import { ruleMetadata } from "./metadata.js";

describe("rule calibration", () => {
  it("has an entry for every rule and no entry for an unknown rule", () => {
    const ids = new Set(ruleMetadata.map((m) => m.id));
    for (const id of ids) expect(calibration[id], id).toBeDefined();
    for (const id of Object.keys(calibration)) expect(ids.has(id), `${id} is not a rule`).toBe(true);
  });

  it("anchors every rule at its default severity, so the two cannot drift apart", () => {
    for (const m of ruleMetadata) expect(getCalibration(m.id)?.anchor, m.id).toBe(m.severity);
  });

  it("has a real counterevidence and rationale for every implemented rule", () => {
    for (const m of ruleMetadata.filter((r) => r.implemented)) {
      const c = calibration[m.id]!;
      for (const key of ["rationale", "counterevidence", "raiseWhen", "lowerWhen"] as const) {
        expect(c[key].length, `${m.id}.${key}`).toBeGreaterThan(20);
        expect(c[key], `${m.id}.${key}`).not.toMatch(/^(none|n\/a|not applicable)/i);
      }
    }
  });

  it("defines all four severity anchors", () => {
    expect(Object.keys(SEVERITY_ANCHORS).sort()).toEqual(["critical", "high", "low", "medium"]);
  });
});
