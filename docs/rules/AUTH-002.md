# AUTH-002: Client-side credential comparison

- **Status:** planned, not implemented yet
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

A client-side credential comparison or a localStorage auth flag.

## Why it matters

Anyone can edit the flag or read the credential in the bundle.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A07:2025
- **CWE:** CWE-602, CWE-798

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "AUTH-002": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore AUTH-002 explain why this is safe
```

```ts
// vibe-audit-ignore AUTH-002 explain why this is safe
```
