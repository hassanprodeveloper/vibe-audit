import type * as Sarif from "sarif";
import { fingerprint, getCalibration, getRuleMetadata, sortFindings, type Finding, type Severity } from "@vibe-sentinel/core";
import { TOOL_NAME, TOOL_VERSION } from "./report.js";

const LEVEL: Record<Severity, "error" | "warning" | "note"> = { critical: "error", high: "error", medium: "warning", low: "note" };
/** GitHub maps security-severity: >9 critical, 7-8.9 high, 4-6.9 medium, 0.1-3.9 low. */
const SECURITY_SEVERITY: Record<Severity, string> = { critical: "9.5", high: "8.0", medium: "5.0", low: "2.0" };

export interface SarifOptions {
  /** Base URL of the rule docs, for example ".../docs/rules/"; each rule links to `<base><ID>.md`. */
  helpUriBase?: string;
}

function ruleDescriptor(id: string, severity: Severity, options: SarifOptions): Sarif.ReportingDescriptor {
  const meta = getRuleMetadata(id);
  const cal = getCalibration(id);
  const cweTags = (meta?.standards.cwe ?? []).map((c) => /^CWE-\d+/.exec(c)?.[0]).filter((c): c is string => !!c).map((c) => `external/cwe/${c.toLowerCase()}`);
  const rule: Sarif.ReportingDescriptor = {
    id,
    name: meta?.title ?? id,
    shortDescription: { text: meta?.title ?? id },
    fullDescription: { text: meta?.description ?? id },
    help: { text: [meta?.whyItMatters, meta?.description, cal && `Counterevidence: ${cal.counterevidence}`, cal && `Raise severity when: ${cal.raiseWhen}`, cal && `Lower severity when: ${cal.lowerWhen}`].filter(Boolean).join(" ") || id },
    defaultConfiguration: { level: LEVEL[meta?.severity ?? severity] },
    properties: { tags: ["security", ...cweTags], "security-severity": SECURITY_SEVERITY[meta?.severity ?? severity], precision: "high" },
  };
  if (options.helpUriBase) rule.helpUri = `${options.helpUriBase}${id}.md`;
  return rule;
}

function fixFor(f: Finding, fp: string): Sarif.Fix | undefined {
  if (!f.fix) return undefined;
  // SQL fixes are new migrations (never an edit in the middle of an old one); TS fixes are suggested at the finding's line.
  const uri = f.fix.type === "sql" ? `supabase/migrations/99990101000000_vibe_sentinel_${fp.slice(0, 8)}.sql` : f.file;
  const region: Sarif.Region = f.fix.type === "sql" ? { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 } : { startLine: f.line, startColumn: 1, endLine: f.line, endColumn: 1 };
  return {
    description: { text: `Suggested ${f.fix.type.toUpperCase()} fix:\n${f.fix.code}` },
    artifactChanges: [{ artifactLocation: { uri, uriBaseId: "%SRCROOT%" }, replacements: [{ deletedRegion: region, insertedContent: { text: f.fix.code } }] }],
  };
}

/** Renders findings as a SARIF 2.1.0 log for GitHub code scanning. Output is deterministic. */
export function renderSarif(findings: readonly Finding[], options: SarifOptions = {}): string {
  const sorted = sortFindings(findings);
  const ruleIds = [...new Set(sorted.map((f) => f.ruleId))].sort();
  const rules = ruleIds.map((id) => ruleDescriptor(id, sorted.find((f) => f.ruleId === id)?.severity ?? "low", options));

  const results: Sarif.Result[] = sorted.map((f) => {
    const fp = fingerprint(f);
    const result: Sarif.Result = {
      ruleId: f.ruleId,
      ruleIndex: ruleIds.indexOf(f.ruleId),
      level: LEVEL[f.severity],
      message: { text: f.message },
      locations: [{ physicalLocation: { artifactLocation: { uri: f.file, uriBaseId: "%SRCROOT%" }, region: { startLine: f.line } } }],
      partialFingerprints: { "vibeSentinel/v1": fp, primaryLocationLineHash: `${fp}:1` },
      properties: { confidence: f.confidence, severity: f.severity },
    };
    const fix = fixFor(f, fp);
    if (fix) result.fixes = [fix];
    return result;
  });

  const log: Sarif.Log = {
    $schema: "https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json",
    version: "2.1.0",
    runs: [{ tool: { driver: { name: TOOL_NAME, version: TOOL_VERSION, rules } }, results }],
  };
  return JSON.stringify(log, null, 2) + "\n";
}
