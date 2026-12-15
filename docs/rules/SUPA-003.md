# SUPA-003: Policy checks only that the caller is authenticated

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

A table with an owner column whose policy only checks auth.role() = 'authenticated' or auth.uid() IS NOT NULL instead of auth.uid() = owner.

## Why it matters

Any signed-in user can read or change every other user's rows.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API1:2023
- **CWE:** CWE-639, CWE-863
- **NIST:** SP 800-53 AC-3, SP 800-228 REC-API-12.3

## Examples and fix

Vulnerable and safe examples live in [`fixtures/supa-003`](../../fixtures/supa-003). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "SUPA-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore SUPA-003 explain why this is safe
```

```ts
// vibe-audit-ignore SUPA-003 explain why this is safe
```
