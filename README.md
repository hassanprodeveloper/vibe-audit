# vibe-audit

**The CI check for how AI-built apps lose money and entitlements.**

`vibe-audit` statically scans Supabase-backed SaaS projects (the layouts Lovable, Bolt and Next.js produce) for defects that let users take credits, plans, roles or data they are not entitled to. Every finding has file and line evidence, a severity, a confidence level and a concrete fix.

> Status: early. The scanner, output formats, config, baseline and GitHub Action are implemented. Only two detection rules ship today (SUPA-008 and SUPA-009, both database checks on Supabase migrations). The rest of the catalog below is planned and clearly marked. The package is not published to npm yet.

## What it does and does not claim

- It is a deterministic, repo-level check that can fail a build. It reads your migrations and code; it does not touch deployed apps or databases.
- Documented losses in this space are mostly exposed or leaked API keys and unprotected LLM paths, plus access-control (RLS) exposure. Webhook forgery, credit races and entitlement tampering are proven vulnerability classes, but no verified vibe-coded victim was found, so this project does not describe them as mass incidents.
- A clean scan does not prove an app is secure. Findings are static evidence to confirm, not a guarantee in either direction.
- Platform-provided scanners (for example Lovable's own) are complementary. This tool is the one you can run locally and in CI, and make fail the build.

## Install and run

The CLI needs Node 22 or newer. Until it is published, build it from this repository:

```sh
pnpm install
pnpm run build
node packages/cli/dist/index.mjs scan path/to/your-project
```

Once published, the same commands will work as `npx @vibe-audit/cli scan .`.

## Usage

```sh
vibe-audit scan [path] [options]
vibe-audit report [input.json] [--before a.json --after b.json] [options]
```

`scan` options:

| Option | Meaning |
|---|---|
| `--format pretty\|json\|sarif\|markdown` | Output format. Default `pretty`. |
| `--fail-on critical\|high\|medium\|low\|none` | Lowest severity that makes the exit code 1. Default `low` (any finding). |
| `--config <file>` | Config file. Default: `vibe-audit.config.json` in the scanned directory, if present. |
| `--baseline <file>` | Hide findings already recorded in the baseline. |
| `--write-baseline <file>` | Record current findings as a baseline and exit. |
| `-o, --output <file>` | Write the report to a file instead of stdout. |

Exit codes: `0` clean (or only findings below `--fail-on`), `1` findings at or above `--fail-on`, `2` tool error (unreadable path, invalid config or baseline, or a SQL statement that could not be parsed). Output order is deterministic: severity, file, line, rule id.

## Output formats

- **pretty:** plain-text terminal report with the risk score.
- **json:** `{ schemaVersion, tool, summary, findings, diagnostics }`. Each finding has `id` (a stable fingerprint), `ruleId`, `severity`, `confidence`, `file`, `line`, `message`, optional `fix`, `whyItMatters` and `references`. Tool problems such as an unparsable SQL statement appear in `diagnostics`, not as findings. This file is the input to `report`.
- **sarif:** SARIF 2.1.0 for GitHub code scanning, with rule metadata, locations, fixes (SQL fixes are proposed as a new migration) and `partialFingerprints`.
- **markdown:** a client-ready audit report with an executive summary, risk score, findings table, per-finding evidence, fix and references, and a disclaimer footer with a slot for your own call to action.

The **risk score** is a weighted sum of severities (critical 10, high 5, medium 2, low 1). It is for comparing scans of the same project, not a probability of loss.

### Before and after reports

```sh
vibe-audit scan . --format json -o before.json
# ...fix things...
vibe-audit scan . --format json -o after.json
vibe-audit report --before before.json --after after.json
```

This lists findings as resolved, new or unchanged (matched by fingerprint, so moving code does not make a finding "new") and shows the score change. `vibe-audit report before.json --cta "Book a call"` renders the full Markdown report from one scan.

## Configuration

`vibe-audit.config.json` in the scanned directory:

```json
{
  "rules": {
    "SUPA-009": { "severity": "high" },
    "SUPA-008": { "enabled": false }
  },
  "ignore": ["supabase/migrations/legacy/**"],
  "profile": "lovable"
}
```

- `rules`: switch rules off or override their severity.
- `ignore`: globs (`*`, `**`, `?`) of files whose findings are dropped.
- `profile`: one of `lovable`, `bolt`, `next`, `cursor`. It is validated but no implemented rule reads it yet.

### Inline suppressions

```sql
-- vibe-audit-ignore SUPA-008 only called from the nightly job, execute revoked in prod
```

```ts
// vibe-audit-ignore PAY-001 verified by the upstream gateway
```

The comment applies to its own line or the next line of code. A reason is required: a suppression without one does not suppress and is itself reported as `SUPPRESSION-001`.

## Baseline

Adopt the tool on an existing project without failing on old findings:

```sh
vibe-audit scan . --write-baseline vibe-audit-baseline.json
git add vibe-audit-baseline.json
vibe-audit scan . --baseline vibe-audit-baseline.json   # only new findings fail
```

A finding's fingerprint is its rule id, file and normalized message, not its line number, so unrelated edits do not resurface old findings. If the same finding appears twice, both must be in the baseline.

## GitHub Action

A composite action in [`action/`](action/README.md) runs a pinned CLI version, uploads SARIF to code scanning, writes a job summary, can comment on pull requests, and supports `fail-on` and `baseline` inputs:

```yaml
- uses: actions/checkout@v4
- uses: OWNER/vibe-audit-cli/action@v0
  with:
    fail-on: high
    baseline: vibe-audit-baseline.json
```

See [`action/README.md`](action/README.md) for permissions and limits.

## Rules

Each rule has a page under [`docs/rules/`](docs/rules/) with what it detects, why it matters, a standards mapping (OWASP, CWE, NIST; nearest-fit, by the maintainers, from `research/02`) and configuration. Rules marked Planned are in the catalog (see `PRD.md` section 7) but not implemented; they will not report anything yet.

| Rule | Title | Tier | Default severity | Status |
|---|---|---|---|---|
| [SUPA-008](docs/rules/SUPA-008.md) | Credit RPC callable by anyone | 1 | Critical | Implemented |
| [SUPA-009](docs/rules/SUPA-009.md) | Owner-writable privileged column | 1 | Critical | Implemented |
| [SUPA-002](docs/rules/SUPA-002.md) | Permissive RLS policy | 1 | Critical | Planned |
| [SUPA-001](docs/rules/SUPA-001.md) | Table reachable without RLS | 1 | Critical | Planned |
| [SUPA-003](docs/rules/SUPA-003.md) | Policy checks only that the caller is authenticated | 1 | High | Planned |
| [SUPA-011](docs/rules/SUPA-011.md) | RPC missing from committed SQL | 1 | Medium | Planned |
| [PAY-001](docs/rules/PAY-001.md) | Webhook does not verify the Stripe signature | 1 | Critical | Planned |
| [PAY-003](docs/rules/PAY-003.md) | Grant path without event-level dedupe | 1 | High | Planned |
| [PAY-006](docs/rules/PAY-006.md) | Price or amount taken from the request | 1 | Critical | Planned |
| [PAY-009](docs/rules/PAY-009.md) | Webhook swallows errors or runs after responding | 1 | Medium | Planned |
| [PAY-008](docs/rules/PAY-008.md) | Paywall enforced only in client code | 1 | Medium | Planned |
| [PAY-005](docs/rules/PAY-005.md) | Entitlement granted from a success page | 1 | Medium | Planned |
| [RACE-001](docs/rules/RACE-001.md) | Read-then-write balance update | 1 | High | Planned |
| [RACE-005](docs/rules/RACE-005.md) | Unsafe credit handling in client code or RPC | 2 | High | Planned |
| [RACE-003](docs/rules/RACE-003.md) | No CHECK constraint on balance columns | 2 | Medium | Planned |
| [RACE-002](docs/rules/RACE-002.md) | Deduction after the paid call | 3 | Low | Planned |
| [RACE-004](docs/rules/RACE-004.md) | Atomic deduction fix template | 2 | Low | Planned |
| [EDGE-001](docs/rules/EDGE-001.md) | Edge Function without JWT verification doing privileged work | 1 | High | Planned |
| [EDGE-003](docs/rules/EDGE-003.md) | Service-role client without auth check | 1 | High | Planned |
| [SUPA-007](docs/rules/SUPA-007.md) | User id taken from the request body | 1 | High | Planned |
| [LLM-001](docs/rules/LLM-001.md) | Unauthenticated LLM route | 1 | Critical | Planned |
| [LLM-003](docs/rules/LLM-003.md) | No per-user quota or input bound on LLM route | 1 | High | Planned |
| [LLM-002](docs/rules/LLM-002.md) | No rate limit on LLM route | 1 | Medium | Planned |
| [LLM-004](docs/rules/LLM-004.md) | Client-chosen model or parameters | 3 | Low | Planned |
| [SEC-001](docs/rules/SEC-001.md) | Stripe or Supabase secret in source or history | 2 | Critical | Planned |
| [SEC-006](docs/rules/SEC-006.md) | Service-role secret in SQL migrations or backup env files | 2 | Critical | Planned |
| [SEC-004](docs/rules/SEC-004.md) | Secret-bearing .env committed | 2 | High | Planned |
| [SEC-002](docs/rules/SEC-002.md) | Secret reaches the client bundle | 2 | Critical | Planned |
| [SEC-005](docs/rules/SEC-005.md) | Secrets in built output | 2 | Critical | Planned |
| [SUPA-005](docs/rules/SUPA-005.md) | SECURITY DEFINER without pinned search_path | 2 | High | Planned |
| [SUPA-012](docs/rules/SUPA-012.md) | Public SELECT on money or PII table | 2 | High | Planned |
| [DRIFT-001](docs/rules/DRIFT-001.md) | Policy differs between migrations and the live database | 1 | High | Implemented |
| [DRIFT-002](docs/rules/DRIFT-002.md) | RLS enabled in migrations but disabled live | 1 | Critical | Implemented |
| [DRIFT-003](docs/rules/DRIFT-003.md) | Function privileges differ between migrations and the live database | 1 | High | Implemented |
| [DRIFT-004](docs/rules/DRIFT-004.md) | Table or function live but absent from migrations | 1 | Medium | Implemented |
| [NEXT-002](docs/rules/NEXT-002.md) | Auth only in middleware | 2 | High | Planned |
| [NEXT-003](docs/rules/NEXT-003.md) | Mass assignment with a service-role client | 2 | High | Planned |
| [NEXT-001](docs/rules/NEXT-001.md) | Next.js version vulnerable to CVE-2025-29927 | 3 | High | Planned |
| [AUTH-001](docs/rules/AUTH-001.md) | Admin gating only in client code | 2 | High | Planned |
| [AUTH-002](docs/rules/AUTH-002.md) | Client-side credential comparison | 2 | High | Planned |
| [INPUT-001](docs/rules/INPUT-001.md) | No server-side validation | 3 | Low | Planned |
| [PAY-004](docs/rules/PAY-004.md) | Stripe create without idempotencyKey | 3 | Low | Planned |
| [PAY-002](docs/rules/PAY-002.md) | Body parsed before verification | 3 | Low | Planned |
| [PAY-007](docs/rules/PAY-007.md) | Hardcoded or client-exposed webhook secret | 3 | Critical | Planned |
| [PAY-010](docs/rules/PAY-010.md) | Webhook secret or environment chosen by request data | 3 | Medium | Planned |
| [SUPPRESSION-001](docs/rules/SUPPRESSION-001.md) | Suppression without a reason | tool | Medium | Implemented |

## Live database and exploit harness

- `vibe-audit scan --db-url <postgres url>` (or `VIBE_AUDIT_DB_URL`) reads the deployed schema read-only, runs the schema rules on it and reports drift from your migrations. See [docs/live-mode.md](docs/live-mode.md).
- `vibe-audit exploit webhook|race|idor` reproduces findings against targets you own. Opt-in, never part of the Action. Read [docs/exploit-harness.md](docs/exploit-harness.md) first.

## Development

```sh
pnpm install
pnpm exec tsc -b        # typecheck
pnpm exec vitest run    # tests
pnpm run build
```

Rule pages in `docs/rules/` are generated from `packages/core/src/rules/metadata.ts`. After editing metadata run `UPDATE_RULE_DOCS=1 pnpm exec vitest run docs` and commit the result. Conventions are in [`docs/agents/conventions.md`](docs/agents/conventions.md).
