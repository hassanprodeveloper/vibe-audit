# RACE-004: Atomic deduction fix template

- **Status:** planned, not implemented yet
- **Tier:** Tier 2 (after launch)
- **Default severity:** Low

## What it detects

Fix template only: UPDATE ... SET credits = credits - $1 WHERE id = $2 AND credits >= $1 RETURNING.

## Why it matters

Documents the atomic form that the race rules recommend.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** ASVS V2.3.3, ASVS V2.3.4
- **CWE:** CWE-362, CWE-367

## Examples and fix

Not available yet: this rule is in the catalog (PRD section 7) but has no implementation or fixtures.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

```json
{
  "rules": {
    "RACE-004": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-sentinel-ignore RACE-004 explain why this is safe
```

```ts
// vibe-sentinel-ignore RACE-004 explain why this is safe
```
