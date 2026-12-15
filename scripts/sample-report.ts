import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyConfig, getRuleMetadata, scanWithDiagnostics, type Severity } from "@hassanprodeveloper/core";
import {
  SEVERITY_WEIGHTS, TOOL_VERSION, buildReport, compareReports, renderComparisonMarkdown, type ScanReport,
} from "@hassanprodeveloper/report";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

interface Expected {
  vulnerable: { path: string; pending: { ruleId: string; file: string; reason: string }[] };
  fixed: { path: string };
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const cell = (s: string): string => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** Fake or real, a secret-looking token is never printed in full: first 4 characters only. */
export function redact(text: string): string {
  return text.replace(/\b((?:sk|rk|pk)_(?:live|test)_|whsec_|sb_secret_|sb_publishable_|eyJ)[A-Za-z0-9_.-]{6,}/g, (m) => `${m.slice(0, 4)}[redacted]`);
}

async function scanApp(path: string): Promise<ScanReport> {
  const { findings, diagnostics } = await scanWithDiagnostics(`${repoRoot}${path}`);
  // All rules enabled, so Tier 3 rules that are off by default are included.
  return buildReport(applyConfig(findings, {}, { allRules: true }), diagnostics);
}

function snippet(app: string, file: string, line: number): string {
  const lines = readFileSync(`${repoRoot}${app}/${file}`, "utf8").split("\n");
  const start = Math.max(1, line);
  const end = Math.min(lines.length, start + 3);
  return redact(lines.slice(start - 1, end).map((l, i) => `${String(start + i).padStart(3)}  ${l}`).join("\n"));
}

const countRow = (r: ScanReport): string =>
  `${SEVERITIES.map((s) => r.summary.bySeverity[s]).join(" | ")} | ${r.summary.total} | ${r.summary.riskScore}`;

function generated(before: ScanReport, after: ScanReport, expected: Expected): string {
  const vulnApp = expected.vulnerable.path;
  const rules = [...new Set(before.findings.map((f) => f.ruleId))].sort();
  const out: string[] = [];

  out.push(
    "## 1. Executive summary", "",
    `Scanning \`${vulnApp}\` reported **${before.summary.total} findings** from **${rules.length} distinct rules**, with a risk score of **${before.summary.riskScore}**. ` +
      `Scanning the fixed counterpart \`${expected.fixed.path}\` reported **${after.summary.total} ${after.summary.total === 1 ? "finding" : "findings"}** (risk score ${after.summary.riskScore}).`,
    "",
    `By severity in the vulnerable app: ${SEVERITIES.map((s) => `${before.summary.bySeverity[s]} ${s}`).join(", ")}.`,
    "",
    "Rules that fired: " + rules.map((id) => `${id} (${getRuleMetadata(id)?.title ?? id})`).join("; ") + ".",
    "",
    "## 2. Risk score, before and after", "",
    "| App | Critical | High | Medium | Low | Total | Risk score |", "|---|---|---|---|---|---|---|",
    `| Vulnerable (before) | ${countRow(before)} |`,
    `| Fixed (after) | ${countRow(after)} |`,
    "",
    `Risk score is a weighted sum (${SEVERITIES.map((s) => `${s} ${SEVERITY_WEIGHTS[s]}`).join(", ")} points per finding). It compares scans of one project; it is not a probability of loss.`,
    "",
    "## 3. Findings (vulnerable app)", "",
    "| # | Severity | Confidence | Rule | Title | Location |", "|---|---|---|---|---|---|",
    ...before.findings.map((f, i) =>
      `| ${i + 1} | ${cap(f.severity)} | ${f.confidence} | ${f.ruleId} | ${cell(getRuleMetadata(f.ruleId)?.title ?? f.ruleId)} | \`${f.file}:${f.line}\` |`),
    "",
    "### Seeded but not detected yet", "",
    expected.vulnerable.pending.length === 0
      ? "None. Every seeded issue is covered by an implemented rule."
      : "These issues are seeded in the vulnerable app, but their rules are not implemented yet, so they do not appear above:",
    "",
    ...expected.vulnerable.pending.map((p) => `- ${p.ruleId} in \`${p.file}\`: ${p.reason}`),
    "",
    "## 4. Evidence and fixes", "",
    "Each block shows the file and line the scanner reported, up to four source lines starting there (secret-looking tokens redacted to their first 4 characters), and the fix the scanner proposes.",
    "",
  );

  before.findings.forEach((f, i) => {
    const meta = getRuleMetadata(f.ruleId);
    out.push(
      `### 4.${i + 1} ${f.ruleId}: ${meta?.title ?? f.ruleId}`, "",
      `- **Severity:** ${cap(f.severity)} (confidence: ${f.confidence})`,
      `- **Evidence:** \`${f.file}:${f.line}\``, "",
      f.message, "",
      "```" + (f.file.endsWith(".sql") ? "sql" : "ts"), snippet(vulnApp, f.file, f.line), "```", "",
    );
    if (f.whyItMatters) out.push(`**Why it matters.** ${f.whyItMatters}`, "");
    if (f.calibration) out.push(`**Counterevidence.** ${f.calibration.counterevidence}`, "", `**Severity.** ${f.calibration.rationale}`, "");
    if (f.fix) out.push(`**Fix (${f.fix.type.toUpperCase()}):**`, "", "```" + f.fix.type, f.fix.code, "```", "");
  });

  const cmp = renderComparisonMarkdown(compareReports(before, after)).replace(/^#/gm, "###").replace(/^### Before and after comparison/, "### Summary");
  out.push("## 5. Before and after comparison", "", "Findings are matched by fingerprint (rule, file, normalized message), so a moved line does not count as new.", "", cmp);
  return out.join("\n");
}

const REPRODUCTION = `## 6. Reproduction (template)

> **Hand-written template. NOT EXECUTED for this report.** No live environment, local Supabase instance or Stripe account was used to produce it. Everything above comes from static analysis. The commands below are what a tester would run against their own local copy to confirm the findings; the "expected" comments are predictions from reading the code, not observed results. Run them only against a local \`supabase start\` stack you own, never against someone else's deployment.

### 6.1 Two-account entitlement and IDOR test (SUPA-009, SUPA-008, SUPA-003)

Setup (local only):

\`\`\`sh
cd examples/vulnerable-lovable-saas
supabase start                      # starts a local stack; prints API URL, anon key and service_role key
supabase db reset                   # applies supabase/migrations/*.sql
API=http://127.0.0.1:54321
ANON=<anon key printed by supabase start>
SERVICE=<service_role key printed by supabase start>
DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres
\`\`\`

Create two accounts (local Supabase does not require email confirmation by default):

\`\`\`sh
signup() { curl -s "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \\
  -d "{\\"email\\":\\"$1\\",\\"password\\":\\"example-password-123\\"}"; }
A=$(signup user-a@example.test); B=$(signup user-b@example.test)
A_ID=$(echo "$A" | jq -r .user.id); B_ID=$(echo "$B" | jq -r .user.id); B_TOKEN=$(echo "$B" | jq -r .access_token)
psql "$DB" -c "insert into public.profiles (id) values ('$A_ID'), ('$B_ID');"
psql "$DB" -c "insert into public.documents (owner_id, body) values ('$A_ID', 'user A private note');"
\`\`\`

Test 1, user B sets their own credits and plan (SUPA-009). Expected on the vulnerable app: the request succeeds and returns the edited row. Expected on the fixed app: an error, and the row is unchanged.

\`\`\`sh
curl -s -X PATCH "$API/rest/v1/profiles?id=eq.$B_ID" \\
  -H "apikey: $ANON" -H "Authorization: Bearer $B_TOKEN" \\
  -H "Content-Type: application/json" -H "Prefer: return=representation" \\
  -d '{"credits": 100000, "plan": "pro"}'
\`\`\`

Test 2, user B calls the credit RPC (SUPA-008). Expected on the vulnerable app: succeeds. Expected on the fixed app: permission denied.

\`\`\`sh
curl -s -X POST "$API/rest/v1/rpc/add_credits" \\
  -H "apikey: $ANON" -H "Authorization: Bearer $B_TOKEN" -H "Content-Type: application/json" \\
  -d "{\\"p_user_id\\": \\"$B_ID\\", \\"p_amount\\": 1000000}"
\`\`\`

Test 3, user B reads user A's document (SUPA-003). Expected on the vulnerable app: A's row is returned. Expected on the fixed app: an empty list.

\`\`\`sh
curl -s "$API/rest/v1/documents?owner_id=eq.$A_ID" -H "apikey: $ANON" -H "Authorization: Bearer $B_TOKEN"
\`\`\`

### 6.2 Forged webhook and redelivery (PAY-001, PAY-003)

\`\`\`sh
supabase functions serve stripe-webhook --no-verify-jwt   # in a second terminal; set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for the local stack
EVENT="{\\"id\\":\\"evt_example_1\\",\\"type\\":\\"checkout.session.completed\\",\\"data\\":{\\"object\\":{\\"client_reference_id\\":\\"$B_ID\\"}}}"
# The signature below is deliberately invalid.
for i in 1 2; do
  curl -s -X POST "$API/functions/v1/stripe-webhook" -H "stripe-signature: t=1,v1=forged" -H "Content-Type: application/json" -d "$EVENT"
done
psql "$DB" -c "select credits from public.profiles where id = '$B_ID';"
\`\`\`

Expected on the vulnerable app: both requests are accepted and the credits increase twice (500 each). Expected on the fixed app: HTTP 400 "invalid signature" and no change. A correctly signed event delivered twice should be granted once on the fixed app (the second delivery is reported as a duplicate).

Race note: a plain loop of concurrent requests is only a lower bound for race conditions. Seeing no double-spend does not mean an endpoint is safe.
`;

const LIMITATIONS = `## 7. Limitations

> **Hand-written. Not tool output.**

- **Static analysis only.** The scanner reads the repository. It did not run the app, a database or Stripe, and it cannot see what is actually deployed. Repository and deployment can differ.
- **Synthetic subject.** The vulnerable app was written by the maintainers alongside the rules, from shapes catalogued in \`research/09\`. Finding every seeded issue is a regression check, not a measured detection rate or false-positive rate on real projects.
- **A clean scan is not a security guarantee.** The fixed app produces no findings from the current rule set. That says nothing about issues no rule covers, business-logic flaws, or its behaviour on a live system.
- **Some seeded issues may not be detected yet** (see "Seeded but not detected yet" in section 3). They are labelled, not hidden.
- **Scan configuration.** Both apps were scanned with all rules enabled (Tier 3 rules are off by default). A default scan would not show the Tier 3 findings (PAY-002, PAY-004, PAY-007, PAY-010, RACE-002, LLM-004, INPUT-001). Live-database \`DRIFT-*\` rules were not run because no database was used.
- **Mixed stack.** The vulnerable app includes a small Next.js console next to the Vite app so the Next.js rules have something to find. Real Lovable projects are usually one stack.
- **Evidence strength differs by rule.** Documented losses in this space are mostly exposed API keys and unprotected LLM paths. Webhook forgery, credit races and entitlement tampering are proven vulnerability classes, but no verified vibe-coded victim was found. See the README rules table.
- **Confidence matters.** Race and paywall findings are reported with medium confidence and need human confirmation.
- **No manual review.** This is an automated report, not a penetration test or a manual code review.
`;

/** Renders sample-audit-report.md from real scans of the two example apps. Deterministic: no dates or timings. */
export async function buildSampleReport(): Promise<string> {
  const expected: Expected = JSON.parse(readFileSync(`${repoRoot}examples/expected-findings.json`, "utf8"));
  const [before, after] = await Promise.all([scanApp(expected.vulnerable.path), scanApp(expected.fixed.path)]);
  return [
    "# Sample audit report: vulnerable-lovable-saas", "",
    "> **Sample only.** This report was generated by `pnpm sample-report` from real scans of the synthetic example apps in `examples/` (vibe-audit " + TOOL_VERSION + "). The subject is a deliberately vulnerable app with fake keys, not a client project. Sections 1 to 5 are tool output; sections 6 and 7 are hand-written and labelled as such. Regenerate with `pnpm sample-report`.",
    "",
    generated(before, after, expected),
    REPRODUCTION,
    LIMITATIONS,
    "## Disclaimer", "",
    "This report comes from static analysis of a repository. It is not a guarantee of security: a clean result does not prove the absence of vulnerabilities, and findings should be confirmed against the deployed system.",
    "",
  ].join("\n");
}
