# NEXT-003: Mass assignment with a service-role client

- **Status:** planned, not implemented yet
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

.update(body) or .insert(body) with a service-role client in a route handler.

## Why it matters

Callers can set any column, including privileged ones.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API3:2023
- **CWE:** CWE-915, CWE-602

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "NEXT-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore NEXT-003 explain why this is safe
```

```ts
// vibe-audit-ignore NEXT-003 explain why this is safe
```
