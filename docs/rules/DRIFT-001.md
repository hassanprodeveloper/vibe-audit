# DRIFT-001: Policy differs between migrations and the live database

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

A row level security policy exists in the live database but not in the committed migrations, or exists in migrations but is missing live.

## Why it matters

The deployed access rules are not the ones in the repository, so reviews and CI checks of the migrations say nothing about what is actually exposed.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A02:2025, A01:2025
- **CWE:** CWE-16, CWE-284
- **NIST:** SP 800-53 CM-3, SP 800-53 CM-6

## Examples and fix

Findings include a concrete suggested fix where one is known.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "DRIFT-001": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore DRIFT-001 explain why this is safe
```

```ts
// vibe-audit-ignore DRIFT-001 explain why this is safe
```
