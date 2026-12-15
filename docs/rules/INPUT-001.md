# INPUT-001: No server-side validation

- **Status:** planned, not implemented yet
- **Tier:** Tier 3 (off by default)
- **Default severity:** Low

## What it detects

Request JSON written straight to the database. Off by default because it is noisy.

## Why it matters

Unvalidated input can break invariants.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A06:2025
- **CWE:** CWE-20
- **NIST:** SSDF PW.5.1

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "INPUT-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore INPUT-001 explain why this is safe
```

```ts
// vibe-audit-ignore INPUT-001 explain why this is safe
```
