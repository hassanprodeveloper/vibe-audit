# RACE-003: No CHECK constraint on balance columns

- **Status:** planned, not implemented yet
- **Tier:** Tier 2 (after launch)
- **Default severity:** Medium

## What it detects

No CHECK (balance >= 0) on balance or credit columns.

## Why it matters

Nothing in the database stops a balance from going negative.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** ASVS V2.3.2
- **CWE:** CWE-20
- **NIST:** SP 800-53 SI-10 (analogy)

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "RACE-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore RACE-003 explain why this is safe
```

```ts
// vibe-audit-ignore RACE-003 explain why this is safe
```
