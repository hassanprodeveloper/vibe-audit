import { describe, expect, it } from "vitest";
import { scan, type Finding } from "@vibe-sentinel/core";
import { fileURLToPath } from "node:url";
import { renderSarif } from "./index.js";

const fixture = (name: string): string => fileURLToPath(new URL(`../../../fixtures/${name}`, import.meta.url));

const sarifFor = async (dir: string) => JSON.parse(renderSarif(await scan(fixture(dir)))) as import("sarif").Log;

describe("renderSarif", () => {
  it("emits a SARIF 2.1.0 log with one run and the tool driver", async () => {
    const log = await sarifFor("supa-008/vulnerable");
    expect(log.version).toBe("2.1.0");
    expect(log.$schema).toMatch(/sarif-schema-2\.1\.0\.json$/);
    expect(log.runs).toHaveLength(1);
    expect(log.runs[0]?.tool.driver.name).toBe("vibe-sentinel");
  });

  it("maps a finding to a result with location, level and fingerprints", async () => {
    const [result] = (await sarifFor("supa-008/vulnerable")).runs[0]?.results ?? [];
    expect(result).toMatchObject({
      ruleId: "SUPA-008",
      ruleIndex: 0,
      level: "error",
      locations: [{ physicalLocation: { artifactLocation: { uri: "supabase/migrations/20250101000000_credits.sql", uriBaseId: "%SRCROOT%" }, region: { startLine: 6 } } }],
    });
    expect(result?.message.text).toMatch(/add_credits/);
    expect(result?.partialFingerprints?.["vibeSentinel/v1"]).toMatch(/^[0-9a-f]{32}$/);
    expect(result?.partialFingerprints?.primaryLocationLineHash).toMatch(/^[0-9a-f]{32}:1$/);
  });

  it("describes rules with metadata and a security-severity score", async () => {
    const run = (await sarifFor("supa-008/vulnerable")).runs[0];
    const rule = run?.tool.driver.rules?.[0];
    expect(rule?.id).toBe("SUPA-008");
    expect(rule?.shortDescription?.text).toBeTruthy();
    expect(rule?.help?.text).toBeTruthy();
    expect(rule?.help?.text).toContain("Counterevidence:");
    expect(rule?.properties?.["security-severity"]).toBe("9.5");
    expect(rule?.properties?.tags).toEqual(expect.arrayContaining(["security", "external/cwe/cwe-862"]));
    expect(rule?.defaultConfiguration?.level).toBe("error");
  });

  it("attaches the suggested fix as a SARIF fix inserting a new migration", async () => {
    const [result] = (await sarifFor("supa-008/vulnerable")).runs[0]?.results ?? [];
    const fix = result?.fixes?.[0];
    expect(fix?.description?.text).toMatch(/revoke execute/i);
    expect(fix?.artifactChanges[0]?.artifactLocation.uri).toMatch(/^supabase\/migrations\/.*\.sql$/);
    expect(fix?.artifactChanges[0]?.replacements[0]?.insertedContent?.text).toMatch(/^revoke execute/);
  });

  it("indexes rules consistently and sorts deterministically", () => {
    const f = (ruleId: string, severity: Finding["severity"], line: number): Finding => ({ ruleId, severity, confidence: "high", file: "a.sql", line, message: ruleId });
    const log = JSON.parse(renderSarif([f("SUPA-009", "low", 2), f("SUPA-008", "critical", 9), f("SUPA-009", "low", 1)])) as import("sarif").Log;
    const run = log.runs[0];
    expect(run?.tool.driver.rules?.map((r) => r.id)).toEqual(["SUPA-008", "SUPA-009"]);
    for (const r of run?.results ?? []) expect(run?.tool.driver.rules?.[r.ruleIndex ?? -1]?.id).toBe(r.ruleId);
    expect(run?.results?.map((r) => r.level)).toEqual(["error", "note", "note"]);
  });

  it("emits a valid empty run when there are no findings", () => {
    const run = (JSON.parse(renderSarif([])) as import("sarif").Log).runs[0];
    expect(run?.results).toEqual([]);
  });
});
