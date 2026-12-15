# SUPA-012: Public SELECT on money or PII table

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

Public SELECT (USING (true), TO anon) on a table with money or PII columns.

## Why it matters

Anonymous callers can read sensitive data.

## Severity and counterevidence

**Why High.** Anonymous callers can read sensitive columns.

**Strongest case against a finding.** Column names such as price or email may describe public catalog data, not private data.

**Raise severity when:** The columns are PII, tokens or financial data.

**Lower severity, or dismiss, when:** The data is intentionally public, such as a price list.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API3:2023
- **CWE:** CWE-200, CWE-862
- **NIST:** SP 800-53 AC-3

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-012`](../../fixtures/supa-012). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "SUPA-012": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore SUPA-012 explain why this is safe
```

```ts
// vibe-sentinel-ignore SUPA-012 explain why this is safe
```
