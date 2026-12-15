# NEXT-001: Next.js version vulnerable to CVE-2025-29927

- **Status:** implemented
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

Vulnerable and safe examples live in [`fixtures/next-001`](../../fixtures/next-001). Findings include a concrete suggested fix.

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
