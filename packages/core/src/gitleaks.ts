import { findSecrets, redact } from "./rules/secrets.js";
import type { Confidence, Finding } from "./types.js";

/** One gitleaks result, normalised from its JSON or SARIF report. Values are redacted on the way out. */
interface Leak {
  ruleId: string;
  file: string;
  line: number;
  secret: string;
  commit?: string | undefined;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

function fromJson(items: unknown[]): Leak[] {
  return items.filter(isObject).map((r) => ({
    ruleId: str(r.RuleID),
    file: str(r.File),
    line: typeof r.StartLine === "number" ? r.StartLine : 1,
    secret: str(r.Secret) || str(r.Match),
    commit: str(r.Commit) || undefined,
  }));
}

function fromSarif(report: Record<string, unknown>): Leak[] {
  const leaks: Leak[] = [];
  for (const run of Array.isArray(report.runs) ? report.runs : []) {
    for (const result of isObject(run) && Array.isArray(run.results) ? run.results : []) {
      if (!isObject(result)) continue;
      const physical = Array.isArray(result.locations) ? result.locations[0] : undefined;
      const loc = isObject(physical) && isObject(physical.physicalLocation) ? physical.physicalLocation : {};
      const region = isObject(loc.region) ? loc.region : {};
      const snippet = isObject(region.snippet) ? str(region.snippet.text) : "";
      leaks.push({
        ruleId: str(result.ruleId),
        file: isObject(loc.artifactLocation) ? str(loc.artifactLocation.uri) : "",
        line: typeof region.startLine === "number" ? region.startLine : 1,
        secret: snippet,
      });
    }
  }
  return leaks;
}

/** Parses a gitleaks `--report-format json` or `sarif` file. Throws a readable Error for anything else. */
export function parseGitleaksReport(text: string): Leak[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("gitleaks report is not valid JSON");
  }
  if (Array.isArray(data)) return fromJson(data);
  if (isObject(data) && Array.isArray(data.runs)) return fromSarif(data);
  throw new Error("gitleaks report must be a JSON array (--report-format json) or a SARIF document (--report-format sarif)");
}

const RELEVANT = /stripe|supabase|generic/i;

function normalise(file: string, root: string): string {
  const posix = file.replace(/\\/g, "/").replace(/^file:\/\//, "");
  const prefix = root.replace(/\\/g, "/").replace(/\/$/, "") + "/";
  return (posix.startsWith(prefix) ? posix.slice(prefix.length) : posix).replace(/^\.\//, "");
}

/** Maps Stripe, Supabase and generic gitleaks results to SEC-001 findings (gitleaks is never executed). */
export function gitleaksFindings(text: string, root: string): Finding[] {
  return parseGitleaksReport(text)
    .filter((leak) => RELEVANT.test(leak.ruleId))
    .map((leak): Finding => {
      const known = findSecrets(leak.secret)[0];
      const shown = known?.redacted ?? (leak.secret === "" || /^redacted$/i.test(leak.secret) ? "redacted by gitleaks" : redact(leak.secret.trim()));
      const confidence: Confidence = /generic/i.test(leak.ruleId) ? "medium" : "high";
      const file = normalise(leak.file, root);
      return {
        ruleId: "SEC-001",
        severity: "critical",
        confidence,
        file,
        line: leak.line,
        message: `gitleaks rule ${leak.ruleId} found a secret (${shown}) in ${file}${leak.commit ? ` (commit ${leak.commit.slice(0, 8)})` : ""}. Treat it as compromised: rotate it and remove it from history.`,
        fix: { type: "ts", code: "// Rotate the secret in the provider dashboard, then load it from the environment:\nconst key = process.env.SECRET_NAME!;" },
      };
    });
}
