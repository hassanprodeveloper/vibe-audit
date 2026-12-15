# SUPA-012: Public SELECT on money or PII table

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

Public SELECT (USING (true), TO anon) on a table with money or PII columns.

## Why it matters

Anonymous callers can read sensitive data.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API3:2023
- **CWE:** CWE-200, CWE-862
- **NIST:** SP 800-53 AC-3

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-012`](../../fixtures/supa-012). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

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
-- vibe-audit-ignore SUPA-012 explain why this is safe
```

```ts
// vibe-audit-ignore SUPA-012 explain why this is safe
```
