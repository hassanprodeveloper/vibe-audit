import { getRuleMetadata, referencesFor, sortFindings, type Finding, type Severity } from "@hassanprodeveloper/core";
import { SEVERITY_WEIGHTS, riskScore, type ScanReport } from "./report.js";

export interface MarkdownOptions {
  /** Replaces the call-to-action slot in the footer. */
  cta?: string;
  title?: string;
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
const cell = (s: string): string => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const title = (f: Finding): string => getRuleMetadata(f.ruleId)?.title ?? f.ruleId;
const loc = (f: Finding): string => `${f.file}:${f.line}`;
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

function severityBreakdown(by: Record<Severity, number>): string {
  return SEVERITIES.filter((s) => by[s] > 0).map((s) => `${by[s]} ${s}`).join(", ");
}

function details(f: Finding, index: number): string {
  const why = f.whyItMatters ?? getRuleMetadata(f.ruleId)?.whyItMatters;
  const refs = f.references ?? referencesFor(f.ruleId);
  const lines = [
    `### ${index}. ${f.ruleId}: ${title(f)}`,
    "",
    `- **Severity:** ${cap(f.severity)} (confidence: ${f.confidence})`,
    `- **Evidence:** \`${loc(f)}\``,
    "",
    f.message,
  ];
  if (why) lines.push("", `**Why it matters.** ${why}`);
  if (f.calibration) {
    const c = f.calibration;
    lines.push(
      "",
      `**Counterevidence.** ${c.counterevidence}`,
      "",
      `**Severity.** ${c.rationale} Raise it when: ${lowerFirst(c.raiseWhen)} Lower it when: ${lowerFirst(c.lowerWhen)}`,
    );
  }
  if (f.fix) lines.push("", `**Fix (${f.fix.type.toUpperCase()}):**`, "", "```" + (f.fix.type === "sql" ? "sql" : "ts"), f.fix.code, "```");
  if (refs.length) lines.push("", "**References:**", "", ...refs.map((r) => `- ${r}`));
  return lines.join("\n");
}

/** Renders a client-ready Markdown audit report from a JSON scan report. */
export function renderMarkdown(report: ScanReport, options: MarkdownOptions = {}): string {
  const findings = sortFindings(report.findings);
  const { summary } = report;
  const out: string[] = [`# ${options.title ?? "Billing and Entitlement Integrity Audit"}`, "", "## Executive summary", ""];

  out.push(
    summary.total === 0
      ? "No findings. The static checks that ran found nothing to report."
      : `The scan reported ${plural(summary.total, "finding")} (${severityBreakdown(summary.bySeverity)}). Each finding below has file and line evidence, a suggested fix and references.`,
    "",
    "## Risk score",
    "",
    `**Risk score: ${summary.riskScore}**`,
    "",
    `Weighted sum of findings: ${SEVERITIES.map((s) => `${s} ${SEVERITY_WEIGHTS[s]}`).join(", ")} points each. It is a triage aid for comparing scans of the same project, not a probability of loss.`,
    "",
    "## Findings",
    "",
  );

  if (findings.length === 0) out.push("No findings.", "");
  else {
    out.push("| # | Severity | Rule | Title | Location |", "|---|---|---|---|---|");
    findings.forEach((f, i) => out.push(`| ${i + 1} | ${cap(f.severity)} | ${f.ruleId} | ${cell(title(f))} | \`${cell(loc(f))}\` |`));
    out.push("", "## Finding details", "");
    findings.forEach((f, i) => out.push(details(f, i + 1), ""));
  }

  if (report.diagnostics.length > 0) {
    out.push("## Scan diagnostics", "", "The scan was incomplete for these items, so results may be missing findings:", "");
    for (const d of report.diagnostics) out.push(`- \`${d.file}:${d.line}\` ${d.message}`);
    out.push("");
  }

  out.push(
    "## Disclaimer",
    "",
    "This report comes from static analysis of the repository. It is not a guarantee of security: a clean result does not prove the absence of vulnerabilities, and findings should be confirmed against the deployed system. It does not test running services.",
    "",
    "---",
    "",
    `<!-- cta -->${options.cta ?? ""}<!-- /cta -->`,
    "",
  );
  return out.join("\n");
}

export interface Comparison {
  resolved: Finding[];
  new: Finding[];
  unchanged: Finding[];
  scoreBefore: number;
  scoreAfter: number;
  scoreDelta: number;
}

/** Compares two JSON reports by finding id (rule + file + normalized message), ignoring line shifts. */
export function compareReports(before: ScanReport, after: ScanReport): Comparison {
  const remaining = new Map<string, number>();
  for (const f of before.findings) remaining.set(f.id, (remaining.get(f.id) ?? 0) + 1);
  const unchanged: Finding[] = [];
  const added: Finding[] = [];
  for (const f of after.findings) {
    const left = remaining.get(f.id) ?? 0;
    if (left > 0) { remaining.set(f.id, left - 1); unchanged.push(f); } else added.push(f);
  }
  const resolved: Finding[] = [];
  for (const f of before.findings) {
    const left = remaining.get(f.id) ?? 0;
    if (left > 0) { remaining.set(f.id, left - 1); resolved.push(f); }
  }
  const scoreBefore = riskScore(before.findings);
  const scoreAfter = riskScore(after.findings);
  return {
    resolved: sortFindings(resolved), new: sortFindings(added), unchanged: sortFindings(unchanged),
    scoreBefore, scoreAfter, scoreDelta: scoreAfter - scoreBefore,
  };
}

export function renderComparisonMarkdown(c: Comparison): string {
  const section = (name: string, list: Finding[]): string[] => [
    `## ${name} (${list.length})`, "",
    ...(list.length === 0 ? ["None.", ""] : [...list.map((f) => `- **${cap(f.severity)}** ${f.ruleId}: ${f.message} (\`${loc(f)}\`)`), ""]),
  ];
  const delta = `${c.scoreDelta > 0 ? "+" : ""}${c.scoreDelta}`;
  return [
    "# Before and after comparison", "",
    `Risk score: ${c.scoreBefore} -> ${c.scoreAfter} (${delta})`, "",
    ...section("Resolved", c.resolved), ...section("New", c.new), ...section("Unchanged", c.unchanged),
  ].join("\n");
}
