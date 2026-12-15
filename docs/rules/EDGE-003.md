# EDGE-003: Service-role client without auth check

- **Status:** implemented
- **Tier:** Tier 1 (launch)
- **Default severity:** High

## What it detects

A handler uses a service-role client and never calls auth.getUser() or getClaims().

## Why it matters

The service role bypasses RLS, so every caller acts with full database rights.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A01:2025, API5:2023
- **CWE:** CWE-862, CWE-250
- **NIST:** SP 800-53 AC-6

## Examples and fix

Vulnerable and safe examples live in [`fixtures/edge-003`](../../fixtures/edge-003). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-audit.config.json`:

```json
{
  "rules": {
    "EDGE-003": {
      "enabled": false
    }
  }
}
```

Suppress a single finding inline, with a required reason:

```sql
-- vibe-audit-ignore EDGE-003 explain why this is safe
```

```ts
// vibe-audit-ignore EDGE-003 explain why this is safe
```
