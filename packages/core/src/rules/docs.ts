import type { RuleMetadata } from "./metadata.js";
import { getCalibration } from "./calibration.js";

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const TIER: Record<number, string> = { 1: "Tier 1 (launch)", 2: "Tier 2 (after launch)", 3: "Tier 3 (off by default)" };

/**
 * Renders docs/rules/<ID>.md from rule metadata. `fixtureDir` is the repo-relative fixture folder
 * for implemented rules (vulnerable and safe examples), when one exists.
 */
export function renderRuleDoc(rule: RuleMetadata, fixtureDir?: string): string {
  const out = [
    `# ${rule.id}: ${rule.title}`,
    "",
    `- **Status:** ${rule.implemented ? "implemented" : "planned, not implemented yet"}`,
    `- **Tier:** ${TIER[rule.tier]}`,
    `- **Default severity:** ${cap(rule.severity)}`,
    "",
    "## What it detects",
    "",
    rule.description,
    "",
    "## Why it matters",
    "",
    rule.whyItMatters,
    "",
    ...calibrationSection(rule),
    "## Standards mapping",
    "",
    "Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.",
    "",
  ];
  const lists: [string, string[]][] = [["OWASP", rule.standards.owasp], ["CWE", rule.standards.cwe], ["NIST", rule.standards.nist]];
  const present = lists.filter(([, v]) => v.length > 0);
  if (present.length === 0) out.push("None.");
  for (const [name, values] of present) out.push(`- **${name}:** ${values.join(", ")}`);
  out.push("", "## Examples and fix", "");
  if (rule.implemented && fixtureDir) {
    out.push(`Vulnerable and safe examples live in [\`${fixtureDir}\`](../../${fixtureDir}). Findings include a concrete suggested fix.`);
  } else if (rule.implemented) {
    out.push("Findings include a concrete suggested fix where one is known.");
  } else {
    out.push("Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.");
  }
  out.push(
    "",
    "## Configuration",
    "",
    "Disable or re-grade the rule in `vibe-sentinel.config.json`:",
    "",
    "```json",
    JSON.stringify({ rules: { [rule.id]: { enabled: false } } }, null, 2),
    "```",
    "",
    "Suppress a single finding inline, with a required reason:",
    "",
    "```sql",
    `-- vibe-sentinel-ignore ${rule.id} explain why this is safe`,
    "```",
    "",
    "```ts",
    `// vibe-sentinel-ignore ${rule.id} explain why this is safe`,
    "```",
    "",
  );
  return out.join("\n");
}

function calibrationSection(rule: RuleMetadata): string[] {
  const c = getCalibration(rule.id);
  if (!c || !rule.implemented) return [];
  return [
    "## Severity and counterevidence",
    "",
    `**Why ${cap(rule.severity)}.** ${c.rationale}`,
    "",
    `**Strongest case against a finding.** ${c.counterevidence}`,
    "",
    `**Raise severity when:** ${c.raiseWhen}`,
    "",
    `**Lower severity, or dismiss, when:** ${c.lowerWhen}`,
    "",
  ];
}
