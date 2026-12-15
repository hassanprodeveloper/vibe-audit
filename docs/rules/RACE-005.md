# RACE-005: Unsafe credit handling in client code or RPC

- **Status:** implemented
- **Tier:** Tier 2 (after launch)
- **Default severity:** High

## What it detects

Balance mutated from browser code, credit cost from the request body, an RPC missing a p_amount > 0 guard, or a fail-open credit check.

## Why it matters

Users can change their balance directly, spend negative amounts, or skip the check when it errors.

## Severity and counterevidence

**Why High.** Users can edit or skip the balance logic directly.

**Strongest case against a finding.** The browser write may be rejected by RLS or a trigger, and the RPC guard may exist in a wrapper.

**Raise severity when:** The balance is writable by the user (see SUPA-009) or a negative p_amount credits the caller.

**Lower severity, or dismiss, when:** RLS or a trigger blocks the write, or the RPC validates the amount upstream.

## Standards mapping

Nearest-fit mapping by the maintainers, based on `research/02`. No standard names these exact scenarios.

- **OWASP:** A06:2025, API6:2023
- **CWE:** CWE-602, CWE-20
- **NIST:** SP 800-53 SI-10

## Examples and fix

Vulnerable and safe examples live in [`fixtures/race-005`](../../fixtures/race-005). Findings include a concrete suggested fix.

## Configuration

Disable or re-grade the rule in `vibe-sentinel.config.json`:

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
-- vibe-sentinel-ignore RACE-005 explain why this is safe
```

```ts
// vibe-sentinel-ignore RACE-005 explain why this is safe
```
