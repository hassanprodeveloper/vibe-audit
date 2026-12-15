# NEXT-001: Next.js version vulnerable to CVE-2025-29927

- **Status:** planned, not implemented yet
- **Tier:** Tier 3 (off by default)
- **Default severity:** High

## What it detects

A Next.js version older than 15.2.3, 14.2.25, 13.5.9 or 12.3.5.

## Why it matters

The middleware authorization bypass applies to those versions.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A06:2025
- **CWE:** CWE-285

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "NEXT-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore NEXT-001 explain why this is safe
```

```ts
// vibe-audit-ignore NEXT-001 explain why this is safe
```
