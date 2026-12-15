# RACE-005: Unsafe credit handling in client code or RPC

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

Balance mutated from browser code, credit cost from the request body, an RPC missing a p_amount > 0 guard, or a fail-open credit check.

## Why it matters

Users can change their balance directly, spend negative amounts, or skip the check when it errors.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A06:2025, API6:2023
- **CWE:** CWE-602, CWE-20
- **NIST:** SP 800-53 SI-10

## Examples and fix

Vulnerable and safe examples live in [`fixtures/race-005`](../../fixtures/race-005). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "RACE-005": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore RACE-005 explain why this is safe
```

```ts
// vibe-audit-ignore RACE-005 explain why this is safe
```
