import { sortFindings } from "./order.js";
import type { Finding } from "./types.js";

export const SUPPRESSION_RULE_ID = "SUPPRESSION-001";

const DIRECTIVE = /^(.*?)(?:--|\/\/)\s*vibe-sentinel-ignore\s+([A-Za-z]+-\d+)\b\s*(.*?)\s*$/;

interface Directive { line: number; ruleId: string; reason: string }

function directivesIn(text: string): Directive[] {
  const out: Directive[] = [];
  text.split("\n").forEach((raw, i) => {
    const m = DIRECTIVE.exec(raw.replace(/\r$/, ""));
    if (m) out.push({ line: i + 1, ruleId: m[2] as string, reason: m[3] as string });
  });
  return out;
}

/** The line a directive applies to: itself if it trails code, otherwise the next non-blank, non-comment line. */
function targetLine(lines: string[], d: Directive): number[] {
  const own = lines[d.line - 1] ?? "";
  const hasCode = (DIRECTIVE.exec(own)?.[1] ?? "").trim() !== "";
  if (hasCode) return [d.line];
  for (let n = d.line; n < lines.length; n++) {
    const t = (lines[n] ?? "").trim();
    if (t !== "" && !t.startsWith("--") && !t.startsWith("//")) return [d.line, n + 1];
  }
  return [d.line];
}

/**
 * Applies inline suppressions of the form `-- vibe-sentinel-ignore RULE-ID reason` (SQL) or
 * `// vibe-sentinel-ignore RULE-ID reason` (TypeScript). A reason is required; a suppression without
 * one does not suppress and is itself reported as SUPPRESSION-001.
 *
 * `readSource` returns the text of a file relative to the scan root. `extraFiles` lists additional
 * files to check for reasonless directives even when they have no findings.
 */
export function applySuppressions(
  findings: readonly Finding[],
  readSource: (file: string) => string | undefined,
  extraFiles: readonly string[] = [],
): { findings: Finding[]; suppressed: Finding[] } {
  const files = [...new Set([...findings.map((f) => f.file), ...extraFiles])];
  const kept = new Set<Finding>(findings);
  const suppressed: Finding[] = [];
  const meta: Finding[] = [];

  for (const file of files) {
    const text = readSource(file);
    if (text === undefined) continue;
    const lines = text.split("\n");
    for (const d of directivesIn(text)) {
      if (d.reason === "") {
        meta.push({
          ruleId: SUPPRESSION_RULE_ID, severity: "medium", confidence: "high", file, line: d.line,
          message: `Suppression of ${d.ruleId} has no reason, so it is ignored. Write "vibe-sentinel-ignore ${d.ruleId} <why this is safe>".`,
        });
        continue;
      }
      const targets = targetLine(lines, d);
      for (const f of findings) {
        if (f.file === file && f.ruleId === d.ruleId && targets.includes(f.line) && kept.delete(f)) suppressed.push(f);
      }
    }
  }
  return { findings: sortFindings([...kept, ...meta]), suppressed };
}
